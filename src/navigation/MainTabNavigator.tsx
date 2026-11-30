import React, { useEffect, useState } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { createBottomTabNavigator, BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { FONT_FAMILY } from '../theme/typography';
import { radius, shadows, spacing } from '../theme/tokens';
import { api } from '../api/axiosConfig';
import { resolveCommunityMediaUrl } from '../utils/communityHelpers';
import { PatternBackground } from '../components/common/PatternBackground';
import Svg, { Defs, LinearGradient, Stop, Rect } from 'react-native-svg';

import DashboardScreen from '../screens/main/DashboardScreen';
import TeacherAssistantScreen from '../screens/tools/TeacherAssistantScreen';
import ClassManagementScreen from '../screens/classes/ClassManagementScreen';
import TeacherCenterScreen from '../screens/teacherCenter/TeacherCenterScreen';

const Tab = createBottomTabNavigator();

interface FloatingTabBarProps extends BottomTabBarProps {
  avatarUrl: string | null;
  initialChar: string;
}

const FloatingPillTabBar = ({
  state,
  descriptors,
  navigation,
  avatarUrl,
  initialChar,
}: FloatingTabBarProps) => {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const [avatarError, setAvatarError] = useState(false);

  useEffect(() => {
    setAvatarError(false);
  }, [avatarUrl]);

  const gradientFadeColor = isDark ? colors.background : colors.surface;

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.floatingOuter,
        { height: 92 + insets.bottom },
      ]}
    >
      {/* گرادینت سفید ملایم زیر نویگیشن بار */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="navBottomFade" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={gradientFadeColor} stopOpacity="0" />
              <Stop offset="0.45" stopColor={gradientFadeColor} stopOpacity="0.78" />
              <Stop offset="1" stopColor={gradientFadeColor} stopOpacity="0.98" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#navBottomFade)" />
        </Svg>
      </View>

      <View
        pointerEvents="box-none"
        style={[
          styles.floatingWrapper,
          {
            bottom: Math.max(insets.bottom, 12),
            shadowColor: colors.shadow,
          },
        ]}
      >
        <View style={styles.pillContainer}>
          {/* گرادیان افقی پس‌زمینه کپسول (#0C4380 -> #0565A8 -> #0C4380) */}
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Svg width="100%" height="100%">
              <Defs>
                <LinearGradient id="navBarGradient" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0" stopColor={colors.navGradientStart} />
                  <Stop offset="0.5" stopColor={colors.navGradientMid} />
                  <Stop offset="1" stopColor={colors.navGradientEnd} />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="100%" height="100%" fill="url(#navBarGradient)" />
            </Svg>
          </View>
          <PatternBackground color={colors.navInactiveTint} opacity={0.035} />

          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key];
            const label =
              typeof options.tabBarLabel === 'string'
                ? options.tabBarLabel
                : options.title ?? route.name;
            const isFocused = state.index === index;

            const onPress = () => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!isFocused && !event.defaultPrevented) {
                navigation.navigate(route.name);
              }
            };

            const onLongPress = () => {
              navigation.emit({
                type: 'tabLongPress',
                target: route.key,
              });
            };

            const tintColor = isFocused ? colors.navActiveTint : colors.navInactiveTint;

            const renderIcon = () => {
              if (route.name === 'TeacherCenterTab') {
                if (avatarUrl && !avatarError) {
                  return (
                    <Image
                      source={{ uri: avatarUrl }}
                      style={[
                        styles.profileAvatar,
                        {
                          borderColor: isFocused
                            ? colors.navActiveTint
                            : colors.navInactiveTint,
                          borderWidth: isFocused ? 2 : 1.5,
                        },
                      ]}
                      resizeMode="cover"
                      onError={() => setAvatarError(true)}
                    />
                  );
                }
                return (
                  <View
                    style={[
                      styles.profileFallback,
                      {
                        backgroundColor: isFocused
                          ? colors.navActiveTint
                          : colors.primaryLight,
                        borderColor: isFocused
                          ? colors.navActiveTint
                          : colors.navInactiveTint,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.profileFallbackText,
                        { color: colors.navInactiveTint },
                      ]}
                    >
                      {initialChar}
                    </Text>
                  </View>
                );
              }

              let iconSource = require('../assets/image/nav-home-outline.webp');
              if (route.name === 'HomeTab') {
                iconSource = isFocused
                  ? require('../assets/image/nav-home-active.webp')
                  : require('../assets/image/nav-home-outline.webp');
              } else if (route.name === 'ToolsTab') {
                iconSource = isFocused
                  ? require('../assets/image/nav-tools-active.webp')
                  : require('../assets/image/nav-tools-outline.webp');
              } else if (route.name === 'ClassTab') {
                iconSource = isFocused
                  ? require('../assets/image/nav-classes-active.webp')
                  : require('../assets/image/nav-classes-outline.webp');
              }

              return (
                <Image
                  source={iconSource}
                  style={[styles.webpNavIcon, { tintColor }]}
                  resizeMode="contain"
                />
              );
            };

            const showDivider =
              index < state.routes.length - 1 &&
              !isFocused &&
              state.index !== index + 1;

            return (
              <React.Fragment key={route.key}>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityState={isFocused ? { selected: true } : {}}
                  accessibilityLabel={options.tabBarAccessibilityLabel}
                  onPress={onPress}
                  onLongPress={onLongPress}
                  activeOpacity={0.85}
                  style={[
                    styles.tabItem,
                    isFocused && [
                      styles.tabItemActive,
                      { backgroundColor: colors.navActiveBg },
                    ],
                  ]}
                >
                  {renderIcon()}
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.tabLabel,
                      {
                        color: tintColor,
                        fontFamily: FONT_FAMILY.bold,
                      },
                    ]}
                  >
                    {label}
                  </Text>
                </TouchableOpacity>
                {showDivider && (
                  <View
                    style={[
                      styles.tabDivider,
                      { backgroundColor: colors.navDivider },
                    ]}
                  />
                )}
              </React.Fragment>
            );
          })}
        </View>
      </View>
    </View>
  );
};

const MainTabNavigator = () => {
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [initialChar, setInitialChar] = useState<string>('م');

  useEffect(() => {
    let active = true;
    const applyProfile = (profile: any) => {
      if (!active || !profile) return;
      const rawAvatar = profile.avatar || profile.user?.avatar;
      const fullName = profile.fullName || profile.user?.fullName || '';
      if (rawAvatar) {
        setAvatarUrl(resolveCommunityMediaUrl(rawAvatar) || null);
      }
      if (fullName.trim()) {
        setInitialChar(fullName.trim().charAt(0));
      }
    };

    api.get('/teacher/profile')
      .then((res) => {
        if (res?.data?.success && res.data.data) {
          applyProfile(res.data.data);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  return (
    <Tab.Navigator
      initialRouteName="HomeTab"
      screenOptions={{ headerShown: false }}
      tabBar={(props) => (
        <FloatingPillTabBar
          {...props}
          avatarUrl={avatarUrl}
          initialChar={initialChar}
        />
      )}
    >
      <Tab.Screen 
        name="HomeTab" 
        component={DashboardScreen} 
        options={{ title: 'خانه' }} 
      />
      <Tab.Screen 
        name="ToolsTab" 
        component={TeacherAssistantScreen} 
        options={{ 
          title: 'دستیار معلم',
          lazy: false,
        }} 
      />
      <Tab.Screen 
        name="ClassTab" 
        component={ClassManagementScreen} 
        options={{ title: 'مدیریت کلاس' }} 
      />
      <Tab.Screen 
        name="TeacherCenterTab" 
        component={TeacherCenterScreen} 
        options={{ title: 'میز کار من' }} 
      />
    </Tab.Navigator>
  );
};

const styles = StyleSheet.create({
  floatingOuter: {
    position: 'absolute',
    bottom: 0,
    start: 0,
    end: 0,
  },
  floatingWrapper: {
    position: 'absolute',
    start: spacing.base,
    end: spacing.base,
    borderRadius: radius.full,
    elevation: 8,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 14,
  },
  webpNavIcon: {
    width: 24,
    height: 24,
  },
  pillContainer: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    borderRadius: radius.full,
    overflow: 'hidden',
    paddingVertical: 5,
    paddingHorizontal: 10,
    gap: 4,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    paddingHorizontal: 2,
    borderRadius: radius.xl,
  },
  tabItemActive: {
    borderRadius: radius.xl,
    paddingVertical: 4,
    marginHorizontal: 3,
  },
  tabDivider: {
    width: 1,
    height: 24,
  },
  tabLabel: {
    fontSize: 10.5,
    marginTop: 0,
    textAlign: 'center',
  },
  profileAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  profileFallback: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileFallbackText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.bold,
  },
});

export default MainTabNavigator;
