import axios, { AxiosRequestConfig, AxiosResponse } from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getToken } from '../utils/storage';
import { generateHMACSignature } from '../utils/security';
import {
  apiCache,
  buildCacheKey,
  getCachePolicy,
  getMutationInvalidationTags,
} from './apiCache';

apiCache.setStorage(AsyncStorage);

type NetworkStatusListener = (online: boolean) => void;
const networkListeners = new Set<NetworkStatusListener>();

export function subscribeNetworkStatus(listener: NetworkStatusListener): () => void {
  networkListeners.add(listener);
  return () => networkListeners.delete(listener);
}

export function emitNetworkStatus(online: boolean) {
  networkListeners.forEach((fn) => {
    try {
      fn(online);
    } catch {}
  });
}

// کلیدهای ذخیره‌سازی وضعیت سرور در حافظه پایدار اپ
export const SERVER_MODE_STORAGE_KEY = '@kitayar_server_mode';
export const CUSTOM_LOCAL_URL_STORAGE_KEY = '@kitayar_custom_local_url';

// آدرس‌های دو حالت:
// ۱. سرور آنلاین کیتایار (پیش‌فرض پروداکشن)
export const PROD_SERVER_URL = 'https://api.kitayar.ir/api';

// ۲. سرور محلی (حالت توسعه و شبیه‌ساز)
export const DEFAULT_LOCAL_SERVER_URL = 'http://10.0.2.2:5001/api';

export type ServerMode = 'server' | 'local';

// مقدار اولیه پیش‌فرض: سرور آنلاین
export let BASE_URL = PROD_SERVER_URL;

// لیست مسیرهایی که باید با HMAC امضا بشن
const SECURE_ROUTES = [
  '/teacher/builder/generate'
];

export const api = axios.create({
  baseURL: PROD_SERVER_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
});

// اینترسپتور درخواست‌ها (Request Interceptor)
api.interceptors.request.use(
  async (config) => {
    const token = await getToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    const isSecureRoute = SECURE_ROUTES.some(route => config.url?.includes(route));

    if (isSecureRoute) {
      const timestamp = Date.now().toString();
      const endpoint = `/api${config.url}`;

      const signature = generateHMACSignature(timestamp, endpoint, config.data);

      config.headers['x-timestamp'] = timestamp;
      config.headers['x-signature'] = signature;
    }

    if (__DEV__) {
      const method = (config.method || 'GET').toUpperCase();
      const fullUrl = (config.baseURL || '') + (config.url || '');
      console.log(`📡 [API Request] [${method}] ${fullUrl}`);
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// اینترسپتور پاسخ‌ها و خطاهای شبکه
api.interceptors.response.use(
  (response) => {
    emitNetworkStatus(true);
    const method = (response.config.method || 'GET').toUpperCase();
    if (method !== 'GET' && response.config.url) {
      const tags = getMutationInvalidationTags(response.config.url);
      if (tags.length > 0) {
        apiCache.invalidateTags(tags);
      }
    }
    if (__DEV__) {
      const fullUrl = (response.config.baseURL || '') + (response.config.url || '');
      console.log(`✅ [API Success] [${method}] ${fullUrl} (کد: ${response.status})`);
    }
    return response;
  },
  (error) => {
    const config = error.config || {};
    const method = (config.method || 'GET').toUpperCase();
    const fullUrl = (config.baseURL || '') + (config.url || '');
    const status = error.response ? error.response.status : (error.code || 'NO_RESPONSE');
    const responseData = error.response?.data;

    emitNetworkStatus(Boolean(error.response));

    if (__DEV__) {
      console.warn(
        `⚠️ [API Error] [${method}] ${fullUrl} (${status})`,
        responseData || error.message
      );
    }

    error.message = `${error.message} [مسیر: ${method} ${fullUrl}]`;
    error.url = fullUrl;
    error.method = method;
    error.status = status;

    return Promise.reject(error);
  }
);

// لایه کش و جلوگیری از درخواست‌های تکراری همزمان روی تمام api.get ها
const rawGet = api.get.bind(api);
api.get = (async <T = any, R = AxiosResponse<T>, D = any>(
  url: string,
  config?: AxiosRequestConfig<D> & { forceRefresh?: boolean }
): Promise<R> => {
  const policy = getCachePolicy(url);
  const key = buildCacheKey(url, config?.params);
  const forceRefresh = Boolean(config?.forceRefresh || config?.headers?.['x-cache-bypass']);

  if (!forceRefresh && policy.ttlMs > 0) {
    const cached = await apiCache.get<T>(key, policy.ttlMs);
    if (cached?.isFresh) {
      return {
        data: cached.data,
        status: 200,
        statusText: 'OK',
        headers: { 'x-from-cache': '1' },
        config: (config || {}) as any,
      } as unknown as R;
    }
  }

  return apiCache.dedupe<R>(key, async () => {
    try {
      const response = await rawGet<T, R, D>(url, config);
      if (policy.ttlMs > 0) {
        apiCache.set(key, (response as any)?.data, policy);
      }
      return response as R;
    } catch (err: any) {
      // هنگام قطع اینترنت یا عدم دسترسی، در صورت وجود نسخه کش‌شده قبلی همان را نمایش بده تا صفحه کار کند
      if (!err?.response && policy.ttlMs > 0) {
        const stale = await apiCache.get<T>(key, policy.ttlMs);
        if (stale) {
          return {
            data: stale.data,
            status: 200,
            statusText: 'OK',
            headers: { 'x-from-cache': 'stale' },
            config: (config || {}) as any,
          } as unknown as R;
        }
      }
      throw err;
    }
  });
}) as typeof api.get;

// دریافت تنظیمات جاری سرور
export async function getServerConfig(): Promise<{ mode: ServerMode; url: string }> {
  try {
    const savedMode = await AsyncStorage.getItem(SERVER_MODE_STORAGE_KEY);
    if (savedMode === 'local') {
      const customUrl = await AsyncStorage.getItem(CUSTOM_LOCAL_URL_STORAGE_KEY);
      const url = customUrl?.trim() || DEFAULT_LOCAL_SERVER_URL;
      return { mode: 'local', url };
    }
  } catch (e) {
    console.warn('Error reading server config:', e);
  }
  return { mode: 'server', url: PROD_SERVER_URL };
}

// تغییر حالت سرور و به‌روزرسانی آنی axios instance
export async function setServerMode(mode: ServerMode, customLocalUrl?: string): Promise<string> {
  let targetUrl = PROD_SERVER_URL;
  if (mode === 'local') {
    targetUrl = customLocalUrl?.trim() || DEFAULT_LOCAL_SERVER_URL;
    await AsyncStorage.setItem(SERVER_MODE_STORAGE_KEY, 'local');
    if (customLocalUrl) {
      await AsyncStorage.setItem(CUSTOM_LOCAL_URL_STORAGE_KEY, customLocalUrl.trim());
    }
  } else {
    targetUrl = PROD_SERVER_URL;
    await AsyncStorage.setItem(SERVER_MODE_STORAGE_KEY, 'server');
  }

  api.defaults.baseURL = targetUrl;
  BASE_URL = targetUrl;
  return targetUrl;
}

// بررسی سلامت ارتباط با سرور
export async function checkServerHealth(testUrl?: string): Promise<{ ok: boolean; message: string; ms: number }> {
  const target = (testUrl || api.defaults.baseURL || PROD_SERVER_URL).replace(/\/+$/, '');
  const healthUrl = `${target}/health`;
  const start = Date.now();
  try {
    const res = await axios.get(healthUrl, { timeout: 6000 });
    const ms = Date.now() - start;
    if (res.status === 200) {
      return { ok: true, message: 'ارتباط با سرور برقرار است', ms };
    }
    return { ok: false, message: `پاسخ با کد ${res.status}`, ms };
  } catch (err: any) {
    const ms = Date.now() - start;
    return { ok: false, message: err?.message || 'خطا در برقراری ارتباط', ms };
  }
}

// بارگذاری تنظیمات در استارتاپ برنامه
(async () => {
  try {
    const { mode, url } = await getServerConfig();
    api.defaults.baseURL = url;
    BASE_URL = url;
  } catch {}
})();
