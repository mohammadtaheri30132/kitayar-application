import { Platform, PermissionsAndroid } from 'react-native';
import { showInfo } from '../components/feedback';
import {
  getMessaging,
  getToken,
  requestPermission,
  onMessage,
  onNotificationOpenedApp,
  getInitialNotification,
  onTokenRefresh,
  AuthorizationStatus,
  type RemoteMessage,
} from '@react-native-firebase/messaging';
import { api } from '../api/axiosConfig';

export class NotificationService {
  private static isInitialized = false;

  /**
   * درخواست مجوز دریافت نوتیفیکیشن در اندروید ۱۳ به بالا و iOS
   */
  static async requestUserPermission(): Promise<boolean> {
    try {
      if (Platform.OS === 'android') {
        if (Platform.Version >= 33) {
          const granted = await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
          );
          if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
            console.log('[NotificationService] Android notification permission denied');
            return false;
          }
        }
        return true;
      }

      const messaging = getMessaging();
      const authStatus = await requestPermission(messaging);
      const enabled =
        authStatus === AuthorizationStatus.AUTHORIZED ||
        authStatus === AuthorizationStatus.PROVISIONAL;
      return enabled;
    } catch (error) {
      console.warn('[NotificationService] Error requesting notification permission:', error);
      return false;
    }
  }

  /**
   * دریافت و ثبت توکن دستگاه در سرور کیتایار
   */
  static async registerDeviceToken(): Promise<string | null> {
    try {
      const hasPermission = await this.requestUserPermission();
      if (!hasPermission) {
        console.log('[NotificationService] No notification permission granted');
      }

      const messaging = getMessaging();
      const token = await getToken(messaging);
      if (!token) {
        console.warn('[NotificationService] Failed to retrieve FCM token');
        return null;
      }

      // ارسال به بک‌اند جهت ثبت برای معلم
      await api.post('/teacher/notifications/device-token', {
        token,
        platform: Platform.OS,
        deviceName: `${Platform.OS}-${Platform.Version}`,
      });

      console.log('✅ [NotificationService] Teacher device token registered successfully with backend');
      return token;
    } catch (error: any) {
      console.warn('[NotificationService] Error registering device token:', error?.response?.data || error.message);
      return null;
    }
  }

  /**
   * راه‌اندازی شنوندگان نوتیفیکیشن (فورگراند، بک‌گراند و کلیک)
   */
  static setupNotificationListeners(
    onNotificationReceived?: (message: RemoteMessage) => void,
    onNotificationPress?: (message: RemoteMessage) => void
  ) {
    if (this.isInitialized) return () => {};
    this.isInitialized = true;

    const messaging = getMessaging();

    // ۱. دریافت پیام در حالت باز بودن اپلیکیشن (Foreground)
    const unsubscribeOnMessage = onMessage(messaging, async (remoteMessage: RemoteMessage) => {
      console.log('🔔 [FCM Foreground Message]:', remoteMessage);

      if (onNotificationReceived) {
        onNotificationReceived(remoteMessage);
      } else if (remoteMessage.notification?.title) {
        showInfo(
          remoteMessage.notification.body || '',
          remoteMessage.notification.title
        );
      }
    });

    // ۲. کلیک روی نوتیفیکیشن وقتی اپ در پس‌زمینه بود و باز شد
    const unsubscribeOnNotificationOpened = onNotificationOpenedApp(
      messaging,
      (remoteMessage: RemoteMessage) => {
        console.log('🔔 [FCM Notification Opened]:', remoteMessage);
        if (onNotificationPress) {
          onNotificationPress(remoteMessage);
        }
      }
    );

    // ۳. باز شدن اپلیکیشن از حالت کاملاً بسته (Cold Start) با کلیک روی نوتیفیکیشن
    getInitialNotification(messaging)
      .then((remoteMessage: RemoteMessage | null) => {
        if (remoteMessage) {
          console.log('🔔 [FCM Cold Start Notification]:', remoteMessage);
          if (onNotificationPress) {
            onNotificationPress(remoteMessage);
          }
        }
      })
      .catch((err) => console.warn('Error reading initial notification:', err));

    // ۴. به‌روزرسانی توکن در صورت انقضا یا رفرش توسط گوگل
    const unsubscribeOnTokenRefresh = onTokenRefresh(messaging, async (newToken: string) => {
      console.log('🔄 [FCM Token Refreshed]:', newToken);
      try {
        await api.post('/teacher/notifications/device-token', {
          token: newToken,
          platform: Platform.OS,
          deviceName: `${Platform.OS}-${Platform.Version}`,
        });
      } catch (e) {
        console.warn('Failed to refresh FCM token with backend:', e);
      }
    });

    return () => {
      unsubscribeOnMessage();
      unsubscribeOnNotificationOpened();
      unsubscribeOnTokenRefresh();
    };
  }
}
