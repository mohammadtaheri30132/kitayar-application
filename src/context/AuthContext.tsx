import React, { createContext, useState, useEffect, ReactNode } from 'react';
import {
  getToken,
  saveToken,
  removeToken,
  saveNeedsScheduleSetup,
  getCachedNeedsScheduleSetup,
} from '../utils/storage';
import { api, getServerConfig } from '../api/axiosConfig';
import { apiCache } from '../api/apiCache';
import { NotificationService } from '../services/notificationService';

// تعریف ساختار داده‌های کانتکست
interface AuthContextType {
  isLoading: boolean;
  userToken: string | null;
  login: (token: string) => Promise<void>;
  logout: () => Promise<void>;
  connectionError: boolean;
  retryConnection: () => void;
  needsScheduleSetup: boolean;
  setNeedsScheduleSetup: (needs: boolean) => void;
  checkScheduleStatus: () => Promise<boolean>;
}

// ساخت کانتکست
export const AuthContext = createContext<AuthContextType>({
  isLoading: true,
  userToken: null,
  login: async () => {},
  logout: async () => {},
  connectionError: false,
  retryConnection: () => {},
  needsScheduleSetup: false,
  setNeedsScheduleSetup: () => {},
  checkScheduleStatus: async () => false,
});

// ساخت Provider (پوشش‌دهنده‌ای که داده‌ها را به کل اپلیکیشن تزریق می‌کند)
export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [userToken, setUserToken] = useState<string | null>(null);
  const [connectionError, setConnectionError] = useState(false);
  const [needsScheduleSetup, setNeedsScheduleSetup] = useState(false);

  // بررسی وضعیت برنامه هفتگی معلم
  const checkScheduleStatus = async (): Promise<boolean> => {
    try {
      const schedRes = await api.get('/teacher/schedule');
      if (schedRes.data?.success && Array.isArray(schedRes.data.data)) {
        const needs = schedRes.data.data.length === 0;
        setNeedsScheduleSetup(needs);
        saveNeedsScheduleSetup(needs);
        return needs;
      }
    } catch (e) {
      console.warn('checkScheduleStatus failed:', e);
    }
    return false;
  };

  // ورود سریع بدون مسدودسازی اسپلش برای چک اینترنت
  const checkInitialToken = async () => {
    setConnectionError(false);
    try {
      const [cfg, token, cachedNeeds] = await Promise.all([
        getServerConfig(),
        getToken(),
        getCachedNeedsScheduleSetup(),
      ]);

      if (cfg?.url) {
        api.defaults.baseURL = cfg.url;
      }

      setNeedsScheduleSetup(Boolean(token && cachedNeeds));
      setUserToken(token);
      setIsLoading(false);

      // همگام‌سازی برنامه هفتگی و توکن نوتیفیکیشن در پس‌زمینه
      if (token) {
        api
          .get('/teacher/schedule', {
            headers: { Authorization: `Bearer ${token}` },
          })
          .then((schedRes) => {
            if (schedRes.data?.success && Array.isArray(schedRes.data.data)) {
              const needs = schedRes.data.data.length === 0;
              setNeedsScheduleSetup(needs);
              saveNeedsScheduleSetup(needs);
            }
          })
          .catch(() => {});

        NotificationService.registerDeviceToken().catch((err) =>
          console.warn('FCM registration error:', err)
        );
        NotificationService.setupNotificationListeners();
      }
    } catch (error) {
      console.error('Error fetching token:', error);
      setIsLoading(false);
    }
  };

  useEffect(() => {
    checkInitialToken();
  }, []);

  // تابع لاگین (که در صفحات ورود صدا می‌زنیم)
  const login = async (token: string) => {
    await saveToken(token);
    try {
      const schedRes = await api.get('/teacher/schedule', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (schedRes.data?.success && Array.isArray(schedRes.data.data)) {
        const needs = schedRes.data.data.length === 0;
        setNeedsScheduleSetup(needs);
        saveNeedsScheduleSetup(needs);
      }
    } catch (e) {
      console.warn('Login schedule check failed:', e);
    }
    setUserToken(token); // این خط باعث می‌شود مسیرها اتوماتیک عوض شوند

    // ثبت توکن نوتیفیکیشن پس از ورود
    NotificationService.registerDeviceToken().catch((err) =>
      console.warn('FCM registration on login error:', err)
    );
    NotificationService.setupNotificationListeners();
  };

  // تابع خروج
  const logout = async () => {
    await Promise.all([removeToken(), apiCache.clearAll()]);
    setNeedsScheduleSetup(false);
    setUserToken(null);
  };

  return (
    <AuthContext.Provider value={{
      isLoading,
      userToken,
      login,
      logout,
      connectionError,
      retryConnection: checkInitialToken,
      needsScheduleSetup,
      setNeedsScheduleSetup,
      checkScheduleStatus,
    }}>
      {children}
    </AuthContext.Provider>
  );
};