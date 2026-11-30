import { Platform, PermissionsAndroid } from 'react-native';

export const requestGalleryPermission = async (): Promise<boolean> => {
  if (Platform.OS !== 'android') return true;

  try {
    const androidVersion = typeof Platform.Version === 'number' 
      ? Platform.Version 
      : parseInt(String(Platform.Version), 10);

    if (androidVersion >= 33) {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.READ_MEDIA_IMAGES,
        {
          title: 'دسترسی به تصاویر گالری',
          message: 'کیتایار برای انتخاب عکس پروفایل و تصویر کاور نیاز به دسترسی به گالری تصاویر دارد.',
          buttonPositive: 'تایید',
          buttonNegative: 'انصراف',
        }
      );
      return granted === PermissionsAndroid.RESULTS.GRANTED;
    } else {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE,
        {
          title: 'دسترسی به حافظه و گالری',
          message: 'کیتایار برای انتخاب عکس پروفایل و کاور نیاز به دسترسی به حافظه دارد.',
          buttonPositive: 'تایید',
          buttonNegative: 'انصراف',
        }
      );
      return granted === PermissionsAndroid.RESULTS.GRANTED;
    }
  } catch (err) {
    console.warn('Failed to request gallery permission:', err);
    return false;
  }
};
