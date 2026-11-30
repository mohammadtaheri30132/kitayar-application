import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  FlatList,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { ChevronRight, Plus, Calendar, Clock, MapPin, BookOpen } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { spacing, radius, shadows } from '../../theme/tokens';
import { FONT_FAMILY } from '../../theme/typography';
import { toPersianNumbers, PERSIAN_WEEKDAYS } from '../../utils/date/jalaliHelper';
import { PlanningService } from '../../api/planningService';

interface ClassItem {
  id: string;
  title: string;
  classStr: string;
  time: string;
  location: string;
  color: string;
}

interface DayGroup {
  id: number;
  day: string;
  classes: ClassItem[];
}

const ORDERED_DAY_INDICES = [6, 0, 1, 2, 3, 4, 5];

const WeeklyScheduleScreen = ({ navigation }: any) => {
  const { colors } = useTheme();
  const [scheduleState, setScheduleState] = useState<DayGroup[]>([]);
  const [selectedDayId, setSelectedDayId] = useState<number | 'all'>('all');
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  const todayJsIndex = useMemo(() => new Date().getDay(), []);

  const fetchSchedule = useCallback(async () => {
    try {
      const res = await PlanningService.getSchedule();
      if (res.success && Array.isArray(res.data)) {
        const grouped: DayGroup[] = ORDERED_DAY_INDICES.map((idx) => ({
          id: idx,
          day: PERSIAN_WEEKDAYS[idx],
          classes: res.data
            .filter((item: any) => item.dayOfWeek === idx)
            .map((item: any) => ({
              id: item._id,
              title: item.subject || 'بدون نام',
              classStr: item.className || 'بدون کلاس',
              time: item.startTime ? `${item.startTime}${item.endTime ? ` - ${item.endTime}` : ''}` : '',
              location: item.schoolName || item.room || 'نامشخص',
              color: item.color || colors.primary,
            })),
        }));
        setScheduleState(grouped);
      }
    } catch {
      // خطای شبکه توسط لایه API مدیریت می‌شود
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [colors.primary]);

  useFocusEffect(
    useCallback(() => {
      fetchSchedule();
    }, [fetchSchedule])
  );

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    fetchSchedule();
  }, [fetchSchedule]);

  const handleAddClass = useCallback(
    (dayIndex: number) => {
      navigation.navigate('WeeklyScheduleBuilderScreen', { initialDay: dayIndex });
    },
    [navigation]
  );

  const totalClassesCount = useMemo(
    () => scheduleState.reduce((sum, d) => sum + d.classes.length, 0),
    [scheduleState]
  );

  const filterItems = useMemo(
    () => [
      { id: 'all' as const, label: 'همه روزها', count: totalClassesCount, isToday: false },
      ...scheduleState.map((d) => ({
        id: d.id,
        label: d.day,
        count: d.classes.length,
        isToday: d.id === todayJsIndex,
      })),
    ],
    [scheduleState, totalClassesCount, todayJsIndex]
  );

  const visibleDays = useMemo(() => {
    if (selectedDayId === 'all') return scheduleState;
    return scheduleState.filter((d) => d.id === selectedDayId);
  }, [scheduleState, selectedDayId]);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      {/* هدر شیشه‌ای / تمیز مطابق دیزاین اکستنشن */}
      <View
        style={[
          styles.header,
          shadows.sm,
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
          <Text style={[styles.headerTitle, { color: colors.text }]}>برنامه هفتگی من</Text>
          <Text style={[styles.headerSubtitle, { color: colors.textLight }]}>
            {toPersianNumbers(String(totalClassesCount))} کلاس ثبت‌شده در هفته
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.headerActionPill, { backgroundColor: colors.primary }]}
          onPress={() => handleAddClass(selectedDayId === 'all' ? 6 : selectedDayId)}
          activeOpacity={0.85}
        >
          <Plus color={colors.textOnPrimary} size={16} />
          <Text style={[styles.headerActionText, { color: colors.textOnPrimary }]}>افزودن</Text>
        </TouchableOpacity>
      </View>

      {/* نوار فیلتر کپسولی روزهای هفته (راست‌چین با invert برای شروع از راست) */}
      <View style={styles.filterBarWrap}>
        <FlatList
          horizontal
          inverted
          data={filterItems}
          keyExtractor={(item) => String(item.id)}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScrollContent}
          renderItem={({ item }) => {
            const isSelected = selectedDayId === item.id;
            return (
              <TouchableOpacity
                style={[
                  styles.dayPill,
                  {
                    backgroundColor: isSelected ? colors.primary : colors.surface,
                    borderColor: isSelected
                      ? colors.primary
                      : item.isToday
                      ? colors.primarySoft
                      : colors.border,
                  },
                ]}
                onPress={() => setSelectedDayId(item.id)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.dayPillText,
                    { color: isSelected ? colors.textOnPrimary : colors.textSecondary },
                  ]}
                >
                  {item.label}
                  {item.isToday ? ' (امروز)' : ''}
                </Text>
                {(item.count > 0 || item.id === 'all') && (
                  <View
                    style={[
                      styles.pillCountBadge,
                      {
                        backgroundColor: isSelected
                          ? 'rgba(255,255,255,0.22)'
                          : colors.primaryLight,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.pillCountText,
                        { color: isSelected ? colors.textOnPrimary : colors.primary },
                      ]}
                    >
                      {toPersianNumbers(String(item.count))}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          }}
        />
      </View>

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.textLight }]}>
            در حال دریافت برنامه هفتگی...
          </Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          }
        >
          {/* کارت راهنمای بالای صفحه */}
          <View
            style={[
              styles.introCard,
              { backgroundColor: colors.primaryLight, borderColor: colors.primarySoft },
            ]}
          >
            <View style={[styles.introIconBox, { backgroundColor: colors.surface }]}>
              <Calendar color={colors.primary} size={18} />
            </View>
            <Text style={[styles.introText, { color: colors.text }]}>
              برنامه ثابت کلاسی خود را در طول هفته ثبت کنید تا تقویم و یادآورهای روزانه شما به‌صورت خودکار تنظیم شوند.
            </Text>
          </View>

          {/* لیست کارت‌های هر روز */}
          {visibleDays.map((dayInfo) => {
            const isToday = dayInfo.id === todayJsIndex;
            return (
              <View
                key={dayInfo.id}
                style={[
                  styles.daySectionCard,
                  shadows.sm,
                  {
                    backgroundColor: colors.surface,
                    borderColor: isToday ? colors.primarySoft : colors.border,
                  },
                ]}
              >
                <View style={styles.dayHeader}>
                  <View style={styles.dayTitleGroup}>
                    <Text style={[styles.dayTitle, { color: colors.text }]}>{dayInfo.day}</Text>
                    {isToday && (
                      <View style={[styles.todayBadge, { backgroundColor: colors.primaryLight }]}>
                        <Text style={[styles.todayBadgeText, { color: colors.primary }]}>امروز</Text>
                      </View>
                    )}
                  </View>

                  <TouchableOpacity
                    style={[styles.addBtn, { backgroundColor: colors.primaryLight }]}
                    onPress={() => handleAddClass(dayInfo.id)}
                    activeOpacity={0.8}
                  >
                    <Plus color={colors.primary} size={15} />
                    <Text style={[styles.addBtnText, { color: colors.primary }]}>افزودن کلاس</Text>
                  </TouchableOpacity>
                </View>

                {dayInfo.classes.length === 0 ? (
                  <View
                    style={[
                      styles.emptyClassBox,
                      { backgroundColor: colors.surfaceVariant, borderColor: colors.border },
                    ]}
                  >
                    <BookOpen color={colors.textMuted} size={20} />
                    <Text style={[styles.emptyClassText, { color: colors.textLight }]}>
                      برای این روز کلاسی ثبت نشده است.
                    </Text>
                  </View>
                ) : (
                  <View style={styles.classesList}>
                    {dayInfo.classes.map((cls) => (
                      <View
                        key={cls.id}
                        style={[
                          styles.classCard,
                          {
                            backgroundColor: colors.surfaceVariant,
                            borderColor: colors.borderSubtle,
                          },
                        ]}
                      >
                        <View style={[styles.classColorBar, { backgroundColor: cls.color }]} />

                        <View style={styles.classInfo}>
                          <View style={styles.classTopRow}>
                            <Text
                              style={[styles.classTitle, { color: colors.text }]}
                              numberOfLines={1}
                            >
                              {cls.title}
                            </Text>
                            <View style={[styles.classBadge, { backgroundColor: colors.surface }]}>
                              <Text style={[styles.classBadgeText, { color: colors.textSecondary }]}>
                                {cls.classStr}
                              </Text>
                            </View>
                          </View>

                          <View style={styles.classMetaRow}>
                            {cls.time ? (
                              <View style={[styles.timePill, { backgroundColor: colors.primaryLight }]}>
                                <Clock color={colors.primary} size={13} />
                                <Text style={[styles.timePillText, { color: colors.primary }]}>
                                  {toPersianNumbers(cls.time)}
                                </Text>
                              </View>
                            ) : null}

                            <View style={styles.locationRow}>
                              <MapPin color={colors.textLight} size={13} />
                              <Text
                                style={[styles.locationText, { color: colors.textLight }]}
                                numberOfLines={1}
                              >
                                {cls.location}
                              </Text>
                            </View>
                          </View>
                        </View>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            );
          })}
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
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
    lineHeight: 26,
  },
  headerSubtitle: {
    fontSize: 11.5,
    fontFamily: FONT_FAMILY.regular,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  headerActionPill: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
  },
  headerActionText: {
    fontSize: 12.5,
    fontFamily: FONT_FAMILY.bold,
  },
  filterBarWrap: {
    paddingVertical: spacing.md,
  },
  filterScrollContent: {
    paddingHorizontal: spacing.base,
    gap: spacing.sm,
  },
  dayPill: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  dayPillText: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.medium,
  },
  pillCountBadge: {
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: radius.full,
  },
  pillCountText: {
    fontSize: 10.5,
    fontFamily: FONT_FAMILY.bold,
    fontVariant: ['tabular-nums'],
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  loadingText: {
    fontSize: 13,
    fontFamily: FONT_FAMILY.medium,
  },
  content: {
    paddingHorizontal: spacing.base,
    paddingBottom: spacing.xxxl,
    gap: spacing.base,
  },
  introCard: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  introIconBox: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  introText: {
    flex: 1,
    fontSize: 12.5,
    fontFamily: FONT_FAMILY.regular,
    lineHeight: 22,
    textAlign: 'right',
  },
  daySectionCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.base,
    gap: spacing.md,
  },
  dayHeader: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dayTitleGroup: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: spacing.sm,
  },
  dayTitle: {
    fontSize: 15.5,
    fontFamily: FONT_FAMILY.bold,
    textAlign: 'right',
  },
  todayBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  todayBadgeText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.bold,
  },
  addBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.full,
  },
  addBtnText: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.bold,
  },
  emptyClassBox: {
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.base,
    borderRadius: radius.base,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  emptyClassText: {
    fontSize: 12.5,
    fontFamily: FONT_FAMILY.regular,
    textAlign: 'center',
  },
  classesList: {
    gap: spacing.sm,
  },
  classCard: {
    flexDirection: 'row-reverse',
    borderRadius: radius.base,
    borderWidth: 1,
    padding: spacing.md,
    alignItems: 'center',
    gap: spacing.md,
  },
  classColorBar: {
    width: 4,
    height: '100%',
    minHeight: 44,
    borderRadius: radius.full,
  },
  classInfo: {
    flex: 1,
    gap: spacing.sm,
  },
  classTopRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  classTitle: {
    flex: 1,
    fontSize: 14.5,
    fontFamily: FONT_FAMILY.bold,
    textAlign: 'right',
  },
  classBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.sm,
  },
  classBadgeText: {
    fontSize: 11.5,
    fontFamily: FONT_FAMILY.medium,
  },
  classMetaRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  timePill: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  timePillText: {
    fontSize: 11.5,
    fontFamily: FONT_FAMILY.bold,
    fontVariant: ['tabular-nums'],
  },
  locationRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: spacing.xs,
    flexShrink: 1,
  },
  locationText: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.regular,
    textAlign: 'right',
  },
});

export default WeeklyScheduleScreen;
