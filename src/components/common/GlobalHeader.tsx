import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, NativeModules, StatusBar } from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../context/ThemeContext';
import { Bell, Headphones, Settings, Wallet } from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import { PatternBackground } from './PatternBackground';
import { FONT_FAMILY } from '../../theme/typography';
import { radius, shadows, spacing } from '../../theme/tokens';
import { toPersianNumbers } from '../../utils/date/jalaliHelper';
import { resolveCommunityMediaUrl } from '../../utils/communityHelpers';

const { PrayerTimesModule } = NativeModules;

interface GlobalHeaderProps {
  onNotificationPress?: () => void;
  title?: string;
  subtitle?: string;
  dateInfo?: string;
  notificationCount?: number;
  onProfilePress?: () => void;
  fullName?: string;
  userFullName?: string;
  avatarUrl?: string;
  walletBalance?: number;
  onWalletPress?: () => void;
  showWallet?: boolean;
  minimal?: boolean;
  showHomeActions?: boolean;
  onSettingsPress?: () => void;
  onSupportPress?: () => void;
}

const GlobalHeader = ({
  onNotificationPress,
  title = 'کیتایار',
  subtitle,
  dateInfo = 'یار هوشمند معلم',
  notificationCount = 0,
  showHomeActions = false,
  onProfilePress,
  userFullName,
  fullName,
  avatarUrl,
  walletBalance,
  onWalletPress,
  showWallet = true,
  minimal = false,
  onSettingsPress,
  onSupportPress,
}: GlobalHeaderProps) => {
  const { colors, isDark } = useTheme();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const [avatarError, setAvatarError] = useState(false);
  const [nextPrayer, setNextPrayer] = useState<{ name: string; time: string } | null>(null);

  const activeName = userFullName || fullName;
  const resolvedAvatarUrl = resolveCommunityMediaUrl(avatarUrl);

  useEffect(() => {
    setAvatarError(false);
  }, [resolvedAvatarUrl]);

  useFocusEffect(
    useCallback(() => {
      if (!showHomeActions || !PrayerTimesModule?.getTodayPrayerTimesForSelectedCity) return;
      let active = true;
      PrayerTimesModule.getTodayPrayerTimesForSelectedCity()
        .then((res: any) => {
          if (active && res) {
            setNextPrayer({
              name: res.nextPrayerName || 'اوقات شرعی',
              time: res.nextPrayerTime || '',
            });
          }
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }, [showHomeActions])
  );

  const handleNotificationPress = () => {
    if (onNotificationPress) {
      onNotificationPress();
    } else {
      navigation.navigate('NotificationsScreen');
    }
  };

  const handleSettingsPress = () => {
    if (onSettingsPress) {
      onSettingsPress();
    } else {
      navigation.navigate('SettingsScreen');
    }
  };

  const handleSupportPress = () => {
    if (onSupportPress) {
      onSupportPress();
    } else {
      navigation.navigate('SupportTicketsScreen');
    }
  };

  const handleWalletPress = () => {
    if (onWalletPress) {
      onWalletPress();
    } else {
      navigation.navigate('TeacherWalletScreen');
    }
  };

  const displaySubtitle = subtitle || dateInfo;

  const actionBtnBg = minimal
    ? 'transparent'
    : isDark
      ? colors.surfaceVariant
      : '#f8fafc';

  if (showHomeActions) {
    const prayerHeadline = nextPrayer?.name
      ? nextPrayer.time
        ? `${nextPrayer.name} ${toPersianNumbers(nextPrayer.time)} دقیقه`
        : nextPrayer.name
      : 'مشاهده اوقات شرعی';

    return (
      <View style={styles.homeHeaderOuter}>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
        <View
          style={[
            styles.homeHeaderCard,
            {
              backgroundColor: colors.headerSandBg,
              borderBottomColor: colors.headerSandBorder,
              paddingTop: Math.max(insets.top, 12) + spacing.sm,
            },
          ]}
        >
          {/* پترن هماهنگ با سیستم طراحی + موج ملایم پایین هدر */}
          <View pointerEvents="none" style={styles.homeWaveWrap}>
            <PatternBackground
              color={colors.headerSandWave}
              opacity={isDark ? 0.05 : 0.03}
            />
            <Svg width="100%" height="100%" viewBox="0 0 400 96" preserveAspectRatio="none">
              <Path
                d="M0 96 L0 78 Q120 58 235 76 T400 66 L400 96 Z"
                fill={colors.headerSandWave}
                opacity={isDark ? 0.04 : 0.025}
              />
            </Svg>
          </View>

          {/* بخش راست: تاریخ (ضخیم‌تر در بالا) و زمان رویداد شرعی بعدی (ظریف‌تر در پایین) */}
          <TouchableOpacity
            style={styles.homePrayerSide}
            activeOpacity={0.8}
            onPress={() => navigation.navigate('PrayerTimesScreen')}
          >
            <View style={styles.homePrayerTextCol}>
              <Text
                style={[styles.homeDateText, { color: colors.headerSandText }]}
                numberOfLines={1}
              >
                {dateInfo}
              </Text>
              <Text
                style={[styles.homePrayerHeadline, { color: colors.headerSandMuted }]}
                numberOfLines={1}
              >
                {prayerHeadline}
              </Text>
            </View>
          </TouchableOpacity>

          <View
            style={[
              styles.homeVerticalDivider,
              { backgroundColor: colors.headerSandDivider },
            ]}
          />

          {/* بخش چپ: آیکون‌های پشتیبانی، تنظیمات و اعلان‌ها */}
          <View style={styles.homeActionsSide}>
            <TouchableOpacity
              style={[
                styles.homeActionIconBtn,
                {
                  backgroundColor: colors.surfaceVariant,
                  borderColor: colors.border,
                },
              ]}
              onPress={handleSupportPress}
              activeOpacity={0.7}
            >
              <Headphones color={colors.headerSandText} size={18} strokeWidth={1.9} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.homeActionIconBtn,
                {
                  backgroundColor: colors.surfaceVariant,
                  borderColor: colors.border,
                },
              ]}
              onPress={handleSettingsPress}
              activeOpacity={0.7}
            >
              <Settings color={colors.headerSandText} size={18} strokeWidth={1.9} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.homeActionIconBtn,
                {
                  backgroundColor: colors.surfaceVariant,
                  borderColor: colors.border,
                },
              ]}
              onPress={handleNotificationPress}
              activeOpacity={0.7}
            >
              <Bell color={colors.headerSandText} size={18} strokeWidth={1.9} />
              {notificationCount > 0 && (
                <View style={styles.badgeContainer}>
                  <Text style={styles.badgeText}>
                    {notificationCount > 9 ? '+۹' : toPersianNumbers(notificationCount)}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.headerContainer,
        minimal ? styles.headerMinimal : shadows.sm,
        {
          backgroundColor: minimal ? 'transparent' : colors.surface,
          borderBottomColor: minimal ? 'transparent' : colors.borderSubtle || colors.border,
        },
      ]}
    >
      {/* Right Side (Persian Start): User Profile & Date OR Brand */}
      {activeName ? (
        <TouchableOpacity
          style={styles.userSection}
          onPress={onProfilePress || (() => navigation.navigate('ProfileScreen'))}
          activeOpacity={0.75}
        >
          <View
            style={[
              styles.avatarWrapper,
              {
                borderColor: colors.border,
                backgroundColor: isDark ? colors.surfaceVariant : colors.surface,
              },
            ]}
          >
            {resolvedAvatarUrl && !avatarError ? (
              <Image
                source={{ uri: resolvedAvatarUrl }}
                style={styles.avatarImg}
                resizeMode="cover"
                onError={() => setAvatarError(true)}
              />
            ) : (
              <View style={[styles.avatarFallback, { backgroundColor: colors.primary }]}>
                <Text style={styles.avatarFallbackText}>
                  {activeName.trim().charAt(0) || 'م'}
                </Text>
              </View>
            )}
          </View>
          <View style={styles.nameAndWalletCol}>
            <Text style={[styles.userNameText, { color: colors.text }]} numberOfLines={1}>
              {activeName}
            </Text>
            {showWallet ? (
              <Text style={[styles.walletBalanceText, { color: colors.primary }]} numberOfLines={1}>
                موجودی کیف پول: {walletBalance !== undefined ? walletBalance.toLocaleString('fa-IR') : '۰'} تومان
              </Text>
            ) : displaySubtitle ? (
              <Text style={[styles.dateText, { color: colors.textLight }]} numberOfLines={1}>
                {displaySubtitle}
              </Text>
            ) : null}
          </View>
        </TouchableOpacity>
      ) : (
        <View style={styles.brandSection}>
          <Text style={[styles.logoText, { color: colors.primary }]}>{title}</Text>
          {displaySubtitle ? (
            <Text style={[styles.dateText, { color: colors.textLight }]} numberOfLines={1}>
              {displaySubtitle}
            </Text>
          ) : null}
        </View>
      )}

      {/* Left Side (Persian End): Wallet Button & Quick Actions */}
      <View style={[styles.actionsContainer, minimal && { gap: 4 }]}>
        {showWallet && (
          <TouchableOpacity
            style={[
              styles.walletButton,
              {
                backgroundColor: isDark ? 'rgba(16, 185, 129, 0.15)' : '#ecfdf5',
                borderColor: isDark ? '#059669' : '#a7f3d0',
              },
            ]}
            onPress={handleWalletPress}
            activeOpacity={0.7}
          >
            <Wallet color="#10b981" size={16} strokeWidth={2.2} />
            <Text style={styles.walletBtnText}>کیف پول</Text>
          </TouchableOpacity>
        )}

        {showHomeActions && (
          <>
            <TouchableOpacity
              style={styles.actionBtnWrapper}
              onPress={handleSupportPress}
              activeOpacity={0.7}
            >
              <View
                style={[
                  styles.headerBtn,
                  minimal && styles.headerBtnMinimal,
                  { backgroundColor: actionBtnBg },
                ]}
              >
                <Headphones color={colors.textLight} size={minimal ? 20 : 19} strokeWidth={1.8} />
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionBtnWrapper}
              onPress={handleSettingsPress}
              activeOpacity={0.7}
            >
              <View
                style={[
                  styles.headerBtn,
                  minimal && styles.headerBtnMinimal,
                  { backgroundColor: actionBtnBg },
                ]}
              >
                <Settings color={colors.textLight} size={minimal ? 20 : 19} strokeWidth={1.8} />
              </View>
            </TouchableOpacity>
          </>
        )}

        <TouchableOpacity
          style={styles.actionBtnWrapper}
          onPress={handleNotificationPress}
          activeOpacity={0.7}
        >
          <View
            style={[
              styles.headerBtn,
              minimal && styles.headerBtnMinimal,
              { backgroundColor: actionBtnBg },
            ]}
          >
            <Bell color={minimal ? colors.text : colors.text} size={20} strokeWidth={1.8} />
            {notificationCount > 0 && (
              <View style={styles.badgeContainer}>
                <Text style={styles.badgeText}>{notificationCount > 9 ? '+۹' : toPersianNumbers(notificationCount)}</Text>
              </View>
            )}
          </View>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  homeHeaderOuter: {
    marginHorizontal: -spacing.base,
    marginTop: -10,
    marginBottom: spacing.md,
  },
  homeHeaderCard: {
    width: '100%',
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
    borderBottomWidth: 1,
    paddingHorizontal: spacing.base,
    paddingBottom: spacing.md,
    position: 'relative',
  },
  homeWaveWrap: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: 0,
    end: 0,
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
    overflow: 'hidden',
  },
  homePrayerSide: {
    flex: 1,
    flexDirection: 'row-reverse',
    alignItems: 'center',
  },
  homePrayerTextCol: {
    flex: 1,
    alignItems: 'flex-end',
    gap: 2,
  },
  homePrayerHeadline: {
    fontSize: 12.5,
    fontFamily: FONT_FAMILY.medium,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  homeDateText: {
    fontSize: 15,
    fontFamily: FONT_FAMILY.extraBold,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  homeVerticalDivider: {
    width: 1,
    height: 38,
    marginHorizontal: spacing.sm,
  },
  homeActionsSide: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    flexShrink: 0,
    gap: 6,
  },
  homeActionIconBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  headerContainer: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    minHeight: 64,
  },
  headerMinimal: {
    borderBottomWidth: 0,
    paddingTop: 8,
    paddingBottom: 4,
    minHeight: 54,
    elevation: 0,
    shadowOpacity: 0,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 0 },
  },
  userSection: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  avatarWrapper: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    overflow: 'hidden',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  avatarFallback: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarFallbackText: {
    color: '#ffffff',
    fontSize: 16,
    fontFamily: FONT_FAMILY.bold,
  },
  nameAndWalletCol: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    flex: 1,
  },
  userNameText: {
    fontSize: 13.5,
    fontFamily: FONT_FAMILY.bold,
    textAlign: 'right',
  },
  walletBalanceText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.medium,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  walletButton: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
  },
  walletBtnText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.bold,
    color: '#059669',
  },
  actionsContainer: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
  },
  actionBtnWrapper: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  headerBtnMinimal: {
    width: 34,
    height: 34,
    borderRadius: radius.full,
  },
  brandSection: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  logoText: {
    fontSize: 20,
    fontFamily: FONT_FAMILY.black,
    letterSpacing: -0.5,
  },
  dateText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.regular,
    marginTop: 2,
    textAlign: 'right',
  },
  notificationSection: {
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  notificationBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  badgeContainer: {
    position: 'absolute',
    top: 4,
    left: 4,
    backgroundColor: '#ef4444',
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: '#ffffff',
  },
  badgeText: {
    color: '#ffffff',
    fontSize: 9,
    fontFamily: FONT_FAMILY.bold,
  },
});

export default GlobalHeader;
