import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../context/ThemeContext';
import { spacing, radius } from '../../theme/tokens';
import { FONT_FAMILY } from '../../theme/typography';
import { toPersianNumbers } from '../../utils/date/jalaliHelper';
import {
  ChevronRight,
  Bell,
  CheckCircle,
  AlertTriangle,
  Megaphone,
  CheckCheck,
  Check,
} from 'lucide-react-native';
import { api } from '../../api/axiosConfig';

export interface TeacherNotificationItem {
  _id: string;
  title: string;
  body: string;
  type: string;
  priority?: 'low' | 'normal' | 'high' | 'urgent';
  senderName?: string;
  senderRole?: string;
  isRead: boolean;
  createdAt: string;
}

const NotificationsScreen = ({ navigation }: any) => {
  const { colors, isDark } = useTheme();
  const [notifications, setNotifications] = useState<TeacherNotificationItem[]>([]);
  const [filterTab, setFilterTab] = useState<'all' | 'unread'>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchNotifications();
  }, []);

  const fetchNotifications = async () => {
    try {
      const res = await api.get('/teacher/notifications');
      if (res.data?.success) {
        setNotifications(res.data.data || []);
      }
    } catch (e) {
      console.warn('Error fetching teacher notifications:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleMarkAsRead = async (item: TeacherNotificationItem) => {
    if (item.isRead) return;
    setNotifications((prev) =>
      prev.map((n) => (n._id === item._id ? { ...n, isRead: true } : n))
    );
    try {
      await api.post('/teacher/notifications/mark-read', { notificationIds: [item._id] });
    } catch {
      // ignore
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    try {
      await api.post('/teacher/notifications/mark-read', {});
    } catch {
      // ignore
    }
  };

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const visibleNotifications = useMemo(
    () => (filterTab === 'unread' ? notifications.filter((n) => !n.isRead) : notifications),
    [notifications, filterTab]
  );

  const getIconMeta = (type: string, priority?: string) => {
    if (priority === 'urgent' || priority === 'high') {
      return {
        icon: <AlertTriangle color={colors.warning} size={20} />,
        bg: isDark ? '#451a03' : '#fffbeb',
      };
    }
    switch (type) {
      case 'ADMIN_ANNOUNCEMENT':
        return {
          icon: <Megaphone color={colors.primary} size={20} />,
          bg: isDark ? '#172554' : '#eff6ff',
        };
      case 'HOMEWORK':
        return {
          icon: <CheckCircle color={colors.success} size={20} />,
          bg: isDark ? '#064e3b' : '#ecfdf5',
        };
      default:
        return {
          icon: <Bell color={colors.primary} size={20} />,
          bg: isDark ? '#172554' : '#eff6ff',
        };
    }
  };

  const handleNotificationPress = (item: any) => {
    handleMarkAsRead(item);
    if (
      item.data?.screen === 'SupportTicketsScreen' ||
      item.data?.ticketId ||
      item.type === 'SUPPORT_MESSAGE' ||
      (item.title && item.title.includes('پشتیبانی'))
    ) {
      const ticketId = item.data?.ticketId || item.targetId;
      navigation.navigate('SupportTicketsScreen', { ticketId });
    }
  };

  const renderItem = ({ item }: { item: TeacherNotificationItem }) => {
    const iconMeta = getIconMeta(item.type, item.priority);
    // استفاده از رنگ کاملاً مات برای جلوگیری از باگ پس‌زمینه تیره با elevation در اندروید
    const cardBg = item.isRead
      ? colors.surface
      : isDark
      ? '#1e293b'
      : '#eff6ff';
    const cardBorder = item.isRead
      ? colors.border
      : isDark
      ? '#3b82f6'
      : '#bfdbfe';

    return (
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => handleNotificationPress(item)}
        style={[
          styles.notificationCard,
          styles.softShadow,
          { backgroundColor: cardBg, borderColor: cardBorder },
        ]}
      >
        <View style={styles.cardTopRow}>
          <View style={[styles.iconBox, { backgroundColor: iconMeta.bg }]}>{iconMeta.icon}</View>

          <View style={styles.contentContainer}>
            <View style={styles.headerRow}>
              <View style={styles.titleArea}>
                <Text style={[styles.title, { color: colors.text }]}>{item.title}</Text>
                {!item.isRead && (
                  <View style={[styles.newBadge, { backgroundColor: colors.primary }]}>
                    <Text style={[styles.newBadgeText, { color: colors.textOnPrimary }]}>
                      جدید
                    </Text>
                  </View>
                )}
                {item.priority === 'urgent' && (
                  <View style={[styles.priorityBadge, { backgroundColor: colors.dangerLight }]}>
                    <Text style={[styles.priorityText, { color: colors.danger }]}>فوری</Text>
                  </View>
                )}
                {item.priority === 'high' && (
                  <View style={[styles.priorityBadge, { backgroundColor: colors.warningLight }]}>
                    <Text style={[styles.priorityText, { color: colors.warning }]}>مهم</Text>
                  </View>
                )}
              </View>
              <Text style={[styles.time, { color: colors.textLight }]}>
                {toPersianNumbers(new Date(item.createdAt).toLocaleDateString('fa-IR'))}
              </Text>
            </View>

            <Text style={[styles.message, { color: colors.text }]}>{item.body}</Text>

            {item.senderName ? (
              <Text style={[styles.senderNote, { color: colors.textLight }]}>
                فرستنده: {item.senderName}
              </Text>
            ) : null}
          </View>
        </View>

        {!item.isRead && (
          <View style={[styles.cardFooter, { borderTopColor: cardBorder }]}>
            <TouchableOpacity
              style={[styles.markReadBtn, { backgroundColor: colors.primary }]}
              onPress={() => handleMarkAsRead(item)}
              activeOpacity={0.8}
            >
              <Check size={14} color={colors.textOnPrimary} />
              <Text style={[styles.markReadBtnText, { color: colors.textOnPrimary }]}>
                مشاهده شد
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      {/* هدر استاندارد سبک اکستنشن */}
      <View
        style={[
          styles.header,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <TouchableOpacity
          style={[styles.iconCircleBtn, { backgroundColor: colors.surfaceVariant }]}
          onPress={() => navigation.goBack()}
          activeOpacity={0.75}
        >
          <ChevronRight color={colors.text} size={22} />
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>اعلان‌های کیتایار</Text>
          <Text style={[styles.headerSubtitle, { color: colors.textLight }]}>
            {unreadCount > 0
              ? `${toPersianNumbers(String(unreadCount))} اعلان خوانده‌نشده`
              : 'همه اعلان‌ها خوانده شده‌اند'}
          </Text>
        </View>

        <TouchableOpacity
          onPress={handleMarkAllRead}
          style={[
            styles.iconCircleBtn,
            { backgroundColor: unreadCount > 0 ? colors.primaryLight : colors.surfaceVariant },
          ]}
          activeOpacity={0.8}
          disabled={unreadCount === 0}
        >
          <CheckCheck
            size={18}
            color={unreadCount > 0 ? colors.primary : colors.textMuted}
          />
        </TouchableOpacity>
      </View>

      {/* تب‌های کپسولی فیلتر */}
      <View style={styles.tabsWrapper}>
        <View style={[styles.segmentedContainer, { backgroundColor: colors.surfaceVariant }]}>
          {[
            { id: 'all', label: `همه (${toPersianNumbers(notifications.length)})` },
            { id: 'unread', label: `خوانده‌نشده (${toPersianNumbers(unreadCount)})` },
          ].map((tab) => {
            const active = filterTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[
                  styles.segmentedTab,
                  active && [styles.softShadow, { backgroundColor: colors.primary }],
                ]}
                onPress={() => setFilterTab(tab.id as any)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.segmentedTabText,
                    {
                      color: active ? colors.textOnPrimary : colors.textLight,
                      fontFamily: active ? FONT_FAMILY.bold : FONT_FAMILY.medium,
                    },
                  ]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : visibleNotifications.length === 0 ? (
        <View style={styles.emptyWrap}>
          <View
            style={[
              styles.emptyCard,
              styles.softShadow,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={[styles.emptyIconCircle, { backgroundColor: colors.primaryLight }]}>
              <Bell size={30} color={colors.primary} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              {filterTab === 'unread' ? 'اعلان خوانده‌نشده‌ای ندارید' : 'هیچ اعلانی ندارید'}
            </Text>
            <Text style={[styles.emptySubtitle, { color: colors.textLight }]}>
              اعلان‌های ارسالی مدیریت، بخشنامه‌ها و پیام‌های پشتیبانی در این بخش نمایش داده می‌شوند.
            </Text>
          </View>
        </View>
      ) : (
        <FlatList
          data={visibleNotifications}
          keyExtractor={(item) => item._id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchNotifications();
              }}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          }
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  softShadow: {
    elevation: 1,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
  },
  header: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
  },
  iconCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  headerTitle: {
    fontSize: 17,
    fontFamily: FONT_FAMILY.bold,
    textAlign: 'center',
  },
  headerSubtitle: {
    fontSize: 11.5,
    fontFamily: FONT_FAMILY.regular,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  tabsWrapper: {
    paddingHorizontal: spacing.base,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
  },
  segmentedContainer: {
    flexDirection: 'row-reverse',
    borderRadius: radius.full,
    padding: 4,
    gap: 4,
  },
  segmentedTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentedTabText: {
    fontSize: 12.5,
    fontVariant: ['tabular-nums'],
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyWrap: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  emptyCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: radius.full,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  emptyTitle: {
    fontSize: 16,
    fontFamily: FONT_FAMILY.bold,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 12.5,
    fontFamily: FONT_FAMILY.regular,
    textAlign: 'center',
    lineHeight: 21,
  },
  listContent: {
    padding: spacing.base,
    gap: spacing.md,
    paddingBottom: 32,
  },
  notificationCard: {
    padding: spacing.base,
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: spacing.md,
  },
  cardTopRow: {
    flexDirection: 'row-reverse',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: radius.base,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contentContainer: {
    flex: 1,
    gap: spacing.xs,
  },
  headerRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  titleArea: {
    flex: 1,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  title: {
    fontSize: 14,
    fontFamily: FONT_FAMILY.bold,
    textAlign: 'right',
    flexShrink: 1,
  },
  newBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  newBadgeText: {
    fontSize: 10,
    fontFamily: FONT_FAMILY.bold,
  },
  priorityBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  priorityText: {
    fontSize: 10,
    fontFamily: FONT_FAMILY.bold,
  },
  time: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.regular,
    fontVariant: ['tabular-nums'],
  },
  message: {
    fontSize: 12.5,
    fontFamily: FONT_FAMILY.regular,
    lineHeight: 21,
    textAlign: 'right',
  },
  senderNote: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.medium,
    textAlign: 'right',
    marginTop: 2,
  },
  cardFooter: {
    flexDirection: 'row-reverse',
    justifyContent: 'flex-end',
    paddingTop: spacing.sm,
    borderTopWidth: 1,
  },
  markReadBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.full,
  },
  markReadBtnText: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.bold,
  },
});

export default NotificationsScreen;
