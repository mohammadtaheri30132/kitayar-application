import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RefreshCw, WifiOff } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { useNetworkSync } from '../../context/NetworkSyncContext';
import { FONT_FAMILY } from '../../theme/typography';
import { radius, spacing } from '../../theme/tokens';

export const NetworkStatusBanner: React.FC = () => {
  const { syncStatus, retrySync } = useNetworkSync();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const [mounted, setMounted] = useState(syncStatus !== 'online');
  const fadeAnim = useRef(new Animated.Value(syncStatus !== 'online' ? 1 : 0)).current;

  useEffect(() => {
    if (syncStatus === 'syncing' || syncStatus === 'offline') {
      setMounted(true);
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }).start();
    } else {
      // پس از اتمام بررسی و اتصال، نوار به نرمی محو می‌شود
      const timer = setTimeout(() => {
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 320,
          useNativeDriver: true,
        }).start(({ finished }) => {
          if (finished) setMounted(false);
        });
      }, 450);
      return () => clearTimeout(timer);
    }
  }, [syncStatus, fadeAnim]);

  if (!mounted) return null;

  const isOffline = syncStatus === 'offline';
  const bannerBg = isOffline ? colors.error : colors.warning;

  return (
    <Animated.View
      style={[
        styles.bannerWrapper,
        {
          backgroundColor: bannerBg,
          paddingTop: Math.max(insets.top, 4),
          opacity: fadeAnim,
        },
      ]}
    >
      {isOffline ? (
        <View style={styles.offlineContent}>
          <View style={styles.statusGroup}>
            <WifiOff size={15} color={colors.textOnPrimary} />
            <Text style={[styles.statusText, { color: colors.textOnPrimary }]}>
              آنلاین نیستید
            </Text>
          </View>

          <TouchableOpacity
            style={styles.retryPillBtn}
            onPress={retrySync}
            activeOpacity={0.75}
          >
            <RefreshCw size={12} color={colors.textOnPrimary} />
            <Text style={[styles.retryText, { color: colors.textOnPrimary }]}>
              تلاش دوباره
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.syncingContent}>
          <ActivityIndicator size="small" color={colors.textOnPrimary} />
          <Text style={[styles.statusText, { color: colors.textOnPrimary }]}>
            در حال بروزرسانی...
          </Text>
        </View>
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  bannerWrapper: {
    width: '100%',
    paddingHorizontal: spacing.base,
    paddingBottom: spacing.xs + 3,
    zIndex: 999,
  },
  syncingContent: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 28,
  },
  offlineContent: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 30,
  },
  statusGroup: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  statusText: {
    fontSize: 12.5,
    fontFamily: FONT_FAMILY.bold,
    textAlign: 'right',
  },
  retryPillBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  retryText: {
    fontSize: 11.5,
    fontFamily: FONT_FAMILY.bold,
  },
});
