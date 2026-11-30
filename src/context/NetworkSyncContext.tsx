import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  ReactNode,
} from 'react';
import { AppState, AppStateStatus } from 'react-native';
import {
  api,
  getServerConfig,
  subscribeNetworkStatus,
} from '../api/axiosConfig';

export type SyncStatus = 'syncing' | 'online' | 'offline';

interface NetworkSyncContextValue {
  syncStatus: SyncStatus;
  retrySync: () => Promise<void>;
  subscribeRetry: (handler: () => Promise<void> | void) => () => void;
  runSyncTask: <T>(task: () => Promise<T>) => Promise<T>;
}

export const NetworkSyncContext = createContext<NetworkSyncContextValue>({
  syncStatus: 'syncing',
  retrySync: async () => {},
  subscribeRetry: () => () => {},
  runSyncTask: (task) => task(),
});

export const useNetworkSync = () => useContext(NetworkSyncContext);

export const NetworkSyncProvider = ({ children }: { children: ReactNode }) => {
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('syncing');
  const retryHandlers = useRef(new Set<() => Promise<void> | void>());
  const lastActiveTime = useRef<number>(Date.now());
  const isCheckingRef = useRef<boolean>(false);

  const checkHealth = useCallback(async () => {
    if (isCheckingRef.current) return;
    isCheckingRef.current = true;
    setSyncStatus('syncing');

    try {
      const cfg = await getServerConfig();
      if (cfg?.url) {
        api.defaults.baseURL = cfg.url;
      }
      await api.get('/health', { timeout: 5000 });
      setSyncStatus('online');
    } catch {
      setSyncStatus('offline');
    } finally {
      isCheckingRef.current = false;
    }
  }, []);

  const retrySync = useCallback(async () => {
    if (isCheckingRef.current) return;
    isCheckingRef.current = true;
    setSyncStatus('syncing');

    try {
      const cfg = await getServerConfig();
      if (cfg?.url) {
        api.defaults.baseURL = cfg.url;
      }
      await api.get('/health', { timeout: 5000 });
      await Promise.allSettled(
        Array.from(retryHandlers.current).map((fn) => Promise.resolve(fn()))
      );
      setSyncStatus('online');
    } catch {
      setSyncStatus('offline');
    } finally {
      isCheckingRef.current = false;
    }
  }, []);

  const subscribeRetry = useCallback((handler: () => Promise<void> | void) => {
    retryHandlers.current.add(handler);
    return () => {
      retryHandlers.current.delete(handler);
    };
  }, []);

  const runSyncTask = useCallback(async <T,>(task: () => Promise<T>): Promise<T> => {
    setSyncStatus('syncing');
    try {
      const result = await task();
      setSyncStatus('online');
      return result;
    } catch (err: any) {
      setSyncStatus(err?.response ? 'online' : 'offline');
      throw err;
    }
  }, []);

  // بررسی در پس‌زمینه بلافاصله هنگام ورود بدون مسدود کردن صفحه
  useEffect(() => {
    checkHealth();

    const unsubNet = subscribeNetworkStatus((isOnline) => {
      if (!isCheckingRef.current) {
        setSyncStatus((prev) => {
          if (!isOnline) return 'offline';
          return prev === 'offline' ? 'online' : prev;
        });
      }
    });

    const appSub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        const elapsed = Date.now() - lastActiveTime.current;
        if (elapsed > 30000) {
          checkHealth();
        }
      } else if (nextState === 'background') {
        lastActiveTime.current = Date.now();
      }
    });

    return () => {
      unsubNet();
      appSub.remove();
    };
  }, [checkHealth]);

  return (
    <NetworkSyncContext.Provider
      value={{ syncStatus, retrySync, subscribeRetry, runSyncTask }}
    >
      {children}
    </NetworkSyncContext.Provider>
  );
};
