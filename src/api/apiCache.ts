export interface CacheStorageAdapter {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
  getAllKeys?: () => Promise<readonly string[]>;
  multiRemove?: (keys: string[]) => Promise<void>;
}

export interface CachePolicy {
  ttlMs: number;
  persist: boolean;
  tags: string[];
}

interface CacheEntry<T = any> {
  data: T;
  ts: number;
  tags: string[];
}

const CACHE_PREFIX = '@kitayar_cache_v1:';
const MIN = 60 * 1000;
const HOUR = 60 * MIN;

// ترتیب قوانین مهم است: مسیرهای زنده/حساس اول بررسی می‌شوند تا هرگز کش نشوند
const CACHE_RULES: Array<{ match: (url: string) => boolean; policy: CachePolicy }> = [
  // ۱. مسیرهای کاملاً زنده و حساس (بدون کش)
  {
    match: (u) =>
      u.startsWith('/health') ||
      (u.startsWith('/auth/') && u !== '/auth/me') ||
      u.startsWith('/chat/') ||
      u.includes('/attendance-status') ||
      u.includes('/sessions') ||
      u.includes('/attendance') ||
      u.includes('/live') ||
      u.startsWith('/teacher/notifications') ||
      u.startsWith('/teacher/center/requests') ||
      u.startsWith('/teacher/center/class-requests') ||
      u.startsWith('/teacher/center/wallet') ||
      u.includes('/wallet') ||
      u.includes('/dashboard') ||
      u.includes('/finalize-preview') ||
      u.includes('/grade') ||
      u.includes('/submissions') ||
      u.includes('/responses') ||
      u.includes('/analytics') ||
      u.startsWith('/teacher/smart-sheets/lookup'),
    policy: { ttlMs: 0, persist: false, tags: [] },
  },

  // ۲. داده‌های مرجع کم‌تغییر (کش طولانی‌مدت + ذخیره پایدار)
  {
    match: (u) => u.startsWith('/teacher/system-events'),
    policy: { ttlMs: 12 * HOUR, persist: true, tags: ['system-events'] },
  },
  {
    match: (u) => u.startsWith('/teacher/builder/courses'),
    policy: { ttlMs: 6 * HOUR, persist: true, tags: ['builder'] },
  },
  {
    match: (u) => u.startsWith('/teacher/community/categories'),
    policy: { ttlMs: 6 * HOUR, persist: true, tags: ['community-cats'] },
  },
  {
    match: (u) => u.startsWith('/teacher/forms/templates'),
    policy: { ttlMs: 6 * HOUR, persist: true, tags: ['forms-templates'] },
  },
  {
    match: (u) => u.startsWith('/public/') || u.startsWith('/music/'),
    policy: { ttlMs: 1 * HOUR, persist: true, tags: ['public'] },
  },
  {
    match: (u) => u.startsWith('/teacher/announcements/active'),
    policy: { ttlMs: 15 * MIN, persist: true, tags: ['announcements'] },
  },
  {
    match: (u) => u.startsWith('/teacher/in-service/courses'),
    policy: { ttlMs: 15 * MIN, persist: true, tags: ['in-service'] },
  },
  {
    match: (u) => u.startsWith('/extension/config'),
    policy: { ttlMs: 10 * MIN, persist: true, tags: ['extension-news'] },
  },

  // ۳. داده‌های کاربر با تغییر متوسط (کش کوتاه‌مدت + ذخیره پایدار برای باز شدن فوری آفلاین)
  {
    match: (u) => u.startsWith('/teacher/profile') || u === '/auth/me',
    policy: { ttlMs: 10 * MIN, persist: true, tags: ['profile'] },
  },
  {
    match: (u) => u.startsWith('/teacher/schools'),
    policy: { ttlMs: 10 * MIN, persist: true, tags: ['schools'] },
  },
  {
    match: (u) => u.startsWith('/teacher/schedule'),
    policy: { ttlMs: 5 * MIN, persist: true, tags: ['schedule'] },
  },
  {
    match: (u) => u.startsWith('/teacher/classrooms'),
    policy: { ttlMs: 3 * MIN, persist: true, tags: ['classrooms'] },
  },
  {
    match: (u) => u.startsWith('/teacher/events'),
    policy: { ttlMs: 3 * MIN, persist: true, tags: ['events'] },
  },
  {
    match: (u) => u.startsWith('/teacher/tasks'),
    policy: { ttlMs: 2 * MIN, persist: true, tags: ['tasks'] },
  },
  {
    match: (u) => u.startsWith('/teacher/notes'),
    policy: { ttlMs: 3 * MIN, persist: true, tags: ['notes'] },
  },
  {
    match: (u) => u.startsWith('/teacher/homeworks'),
    policy: { ttlMs: 2 * MIN, persist: true, tags: ['homeworks'] },
  },
  {
    match: (u) => u.startsWith('/teacher/questions'),
    policy: { ttlMs: 5 * MIN, persist: true, tags: ['questions'] },
  },
  {
    match: (u) => u.startsWith('/teacher/exams'),
    policy: { ttlMs: 3 * MIN, persist: true, tags: ['exams'] },
  },
  {
    match: (u) => u.startsWith('/teacher/forms'),
    policy: { ttlMs: 3 * MIN, persist: true, tags: ['forms'] },
  },
  {
    match: (u) => u.startsWith('/teacher/community/'),
    policy: { ttlMs: 2 * MIN, persist: true, tags: ['community'] },
  },
  {
    match: (u) => u.startsWith('/teacher/center/overview'),
    policy: { ttlMs: 3 * MIN, persist: true, tags: ['center-overview'] },
  },
  {
    match: (u) => u.startsWith('/teacher/center/'),
    policy: { ttlMs: 3 * MIN, persist: true, tags: ['teacher-center'] },
  },
];

const NO_CACHE: CachePolicy = { ttlMs: 0, persist: false, tags: [] };

const MUTATION_TAG_RULES: Array<[string, string[]]> = [
  ['/teacher/tasks', ['tasks']],
  ['/teacher/notes', ['notes']],
  ['/teacher/events', ['events']],
  ['/teacher/announcements', ['announcements']],
  ['/teacher/schedule', ['schedule']],
  ['/teacher/schools', ['schools']],
  ['/teacher/classrooms', ['classrooms', 'schedule']],
  ['/teacher/homeworks', ['homeworks']],
  ['/teacher/profile', ['profile', 'center-overview']],
  ['/teacher/exams', ['exams']],
  ['/teacher/questions', ['questions']],
  ['/teacher/forms', ['forms']],
  ['/teacher/community', ['community', 'community-cats']],
  ['/teacher/center', ['center-overview', 'teacher-center']],
];

function stableStringify(obj: any): string {
  if (!obj || typeof obj !== 'object') return '';
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort();
  if (keys.length === 0) return '';
  return JSON.stringify(
    keys.reduce((acc, k) => {
      acc[k] = obj[k];
      return acc;
    }, {} as Record<string, any>)
  );
}

export function normalizeUrl(url: string): string {
  const clean = (url || '').trim();
  return clean.startsWith('/') ? clean : `/${clean}`;
}

export function getCachePolicy(url: string): CachePolicy {
  const path = normalizeUrl(url.split('?')[0]);
  for (const rule of CACHE_RULES) {
    if (rule.match(path)) return rule.policy;
  }
  return NO_CACHE;
}

export function buildCacheKey(url: string, params?: any): string {
  const normalized = normalizeUrl(url);
  const p = stableStringify(params);
  return p ? `${normalized}?${p}` : normalized;
}

export function getMutationInvalidationTags(url: string): string[] {
  const path = normalizeUrl(url.split('?')[0]);
  const tags = new Set<string>();
  for (const [prefix, ruleTags] of MUTATION_TAG_RULES) {
    if (path.startsWith(prefix)) {
      ruleTags.forEach((t) => tags.add(t));
    }
  }
  return Array.from(tags);
}

export class ApiCacheManager {
  private memory = new Map<string, CacheEntry>();
  private inFlight = new Map<string, Promise<any>>();
  private storage: CacheStorageAdapter | null = null;

  constructor(storage?: CacheStorageAdapter | null) {
    this.storage = storage ?? null;
  }

  setStorage(storage: CacheStorageAdapter | null) {
    this.storage = storage;
  }

  async get<T = any>(
    key: string,
    ttlMs: number
  ): Promise<{ data: T; isFresh: boolean } | null> {
    if (ttlMs <= 0) return null;

    let entry = this.memory.get(key);
    if (!entry && this.storage) {
      try {
        const raw = await this.storage.getItem(CACHE_PREFIX + key);
        if (raw) {
          const parsed = JSON.parse(raw) as CacheEntry<T>;
          if (parsed && typeof parsed.ts === 'number') {
            entry = parsed;
            this.memory.set(key, entry);
          }
        }
      } catch {
        // نادیده گرفتن کش خراب ذخیره‌شده
      }
    }

    if (!entry) return null;
    const isFresh = Date.now() - entry.ts < ttlMs;
    return { data: entry.data as T, isFresh };
  }

  async set<T = any>(key: string, data: T, policy: CachePolicy): Promise<void> {
    if (policy.ttlMs <= 0) return;
    const entry: CacheEntry<T> = {
      data,
      ts: Date.now(),
      tags: policy.tags,
    };
    this.memory.set(key, entry);
    if (policy.persist && this.storage) {
      try {
        await this.storage.setItem(CACHE_PREFIX + key, JSON.stringify(entry));
      } catch {
        // اگر حافظه پر بود فقط کش رم حفظ می‌شود
      }
    }
  }

  dedupe<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
    const existing = this.inFlight.get(key);
    if (existing) return existing as Promise<T>;

    const promise = fetcher().finally(() => {
      this.inFlight.delete(key);
    });
    this.inFlight.set(key, promise);
    return promise;
  }

  async invalidateTags(tags: string[]): Promise<void> {
    if (tags.length === 0) return;
    const tagSet = new Set(tags);

    const keysToDelete: string[] = [];
    for (const [k, v] of this.memory.entries()) {
      if (v.tags.some((t) => tagSet.has(t))) {
        keysToDelete.push(k);
      }
    }
    keysToDelete.forEach((k) => this.memory.delete(k));

    if (this.storage?.getAllKeys) {
      try {
        const allKeys = await this.storage.getAllKeys();
        const cacheKeys = allKeys.filter((k) => k.startsWith(CACHE_PREFIX));
        const matched: string[] = [];
        for (const storageKey of cacheKeys) {
          const shortKey = storageKey.slice(CACHE_PREFIX.length);
          if (keysToDelete.includes(shortKey)) {
            matched.push(storageKey);
            continue;
          }
          const raw = await this.storage.getItem(storageKey);
          if (raw) {
            const parsed = JSON.parse(raw) as CacheEntry;
            if (parsed?.tags?.some((t) => tagSet.has(t))) {
              matched.push(storageKey);
            }
          }
        }
        if (matched.length > 0) {
          if (this.storage.multiRemove) {
            await this.storage.multiRemove(matched);
          } else {
            await Promise.all(matched.map((k) => this.storage!.removeItem(k)));
          }
        }
      } catch {
        // نادیده گرفتن خطای پاکسازی دیسک
      }
    }
  }

  async clearAll(): Promise<void> {
    this.memory.clear();
    this.inFlight.clear();
    if (this.storage?.getAllKeys) {
      try {
        const allKeys = await this.storage.getAllKeys();
        const cacheKeys = allKeys.filter((k) => k.startsWith(CACHE_PREFIX));
        if (cacheKeys.length > 0) {
          if (this.storage.multiRemove) {
            await this.storage.multiRemove(cacheKeys);
          } else {
            await Promise.all(cacheKeys.map((k) => this.storage!.removeItem(k)));
          }
        }
      } catch {}
    }
  }
}

export const apiCache = new ApiCacheManager();
