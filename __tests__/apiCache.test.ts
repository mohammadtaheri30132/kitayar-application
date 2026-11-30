import {
  ApiCacheManager,
  buildCacheKey,
  getCachePolicy,
  getMutationInvalidationTags,
} from '../src/api/apiCache';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    store,
    getItem: async (k: string) => store.get(k) ?? null,
    setItem: async (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: async (k: string) => {
      store.delete(k);
    },
    getAllKeys: async () => Array.from(store.keys()),
    multiRemove: async (keys: string[]) => {
      keys.forEach((k) => store.delete(k));
    },
  };
}

describe('apiCache policy, deduplication, persistence and invalidation', () => {
  test('never caches real-time endpoints', () => {
    expect(getCachePolicy('/health').ttlMs).toBe(0);
    expect(getCachePolicy('/chat/conversations').ttlMs).toBe(0);
    expect(getCachePolicy('/teacher/notifications').ttlMs).toBe(0);
    expect(getCachePolicy('/teacher/center/wallet').ttlMs).toBe(0);
    expect(getCachePolicy('/teacher/center/requests').ttlMs).toBe(0);
    expect(getCachePolicy('/teacher/center/class-requests').ttlMs).toBe(0);
    expect(getCachePolicy('/teacher/exams/123/dashboard').ttlMs).toBe(0);
    expect(getCachePolicy('/teacher/classrooms/1/sessions').ttlMs).toBe(0);
  });

  test('assigns long TTL to reference data and medium TTL to user lists', () => {
    expect(getCachePolicy('/teacher/system-events').ttlMs).toBeGreaterThanOrEqual(
      12 * 60 * 60 * 1000
    );
    expect(getCachePolicy('/teacher/builder/courses').ttlMs).toBeGreaterThanOrEqual(
      6 * 60 * 60 * 1000
    );
    expect(getCachePolicy('/teacher/schedule').ttlMs).toBe(5 * 60 * 1000);
    expect(getCachePolicy('/teacher/classrooms').ttlMs).toBe(3 * 60 * 1000);
  });

  test('buildCacheKey sorts query params deterministically', () => {
    const k1 = buildCacheKey('teacher/events', { endDate: '1405-09-30', startDate: '1405-09-01' });
    const k2 = buildCacheKey('/teacher/events', { startDate: '1405-09-01', endDate: '1405-09-30' });
    expect(k1).toBe(k2);
    expect(k1).toBe('/teacher/events?{"endDate":"1405-09-30","startDate":"1405-09-01"}');
  });

  test('persists to storage, detects stale entries on TTL expiry, and clears on logout', async () => {
    const storage = createMemoryStorage();
    const cache = new ApiCacheManager(storage);
    const policy = getCachePolicy('/teacher/tasks');

    const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
    await cache.set('/teacher/tasks', { success: true, data: [{ id: 1 }] }, policy);

    // شبیه‌سازی ریست شدن حافظه رم (سرد استارت اپلیکیشن)
    const coldCache = new ApiCacheManager(storage);
    nowSpy.mockReturnValue(1_000_000 + 30_000);
    const freshHit = await coldCache.get('/teacher/tasks', policy.ttlMs);
    expect(freshHit?.isFresh).toBe(true);
    expect(freshHit?.data.data).toEqual([{ id: 1 }]);

    // پس از پایان TTL همچنان داده stale برای استفاده آفلاین باقی می‌ماند
    nowSpy.mockReturnValue(1_000_000 + policy.ttlMs + 5000);
    const staleHit = await coldCache.get('/teacher/tasks', policy.ttlMs);
    expect(staleHit?.isFresh).toBe(false);
    expect(staleHit?.data.data).toEqual([{ id: 1 }]);

    await coldCache.clearAll();
    expect(await coldCache.get('/teacher/tasks', policy.ttlMs)).toBeNull();
    nowSpy.mockRestore();
  });

  test('dedupe merges simultaneous identical requests into one network call', async () => {
    const cache = new ApiCacheManager(createMemoryStorage());
    let calls = 0;
    const fetcher = () =>
      new Promise<string>((resolve) =>
        setTimeout(() => {
          calls += 1;
          resolve('ok');
        }, 15)
      );

    const [a, b, c] = await Promise.all([
      cache.dedupe('/teacher/schedule', fetcher),
      cache.dedupe('/teacher/schedule', fetcher),
      cache.dedupe('/teacher/schedule', fetcher),
    ]);

    expect(a).toBe('ok');
    expect(b).toBe('ok');
    expect(c).toBe('ok');
    expect(calls).toBe(1);
  });

  test('invalidateTags clears affected cache entries after mutations', async () => {
    const storage = createMemoryStorage();
    const cache = new ApiCacheManager(storage);

    await cache.set(
      '/teacher/classrooms',
      { data: ['cls1'] },
      getCachePolicy('/teacher/classrooms')
    );
    await cache.set('/teacher/tasks', { data: ['t1'] }, getCachePolicy('/teacher/tasks'));

    const tags = getMutationInvalidationTags('/teacher/classrooms/123');
    expect(tags).toEqual(expect.arrayContaining(['classrooms', 'schedule']));

    await cache.invalidateTags(tags);

    expect(await cache.get('/teacher/classrooms', 60_000)).toBeNull();
    // کش وظایف نباید بی‌جهت پاک شده باشد
    expect(await cache.get('/teacher/tasks', 60_000)).not.toBeNull();
  });
});
