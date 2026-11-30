import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Modal,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../context/ThemeContext';
import {
  ChevronRight,
  ChevronLeft,
  MapPin,
  Calendar,
  Clock,
  BookOpen,
  Bell,
  Check,
  Search,
  X,
  Info,
  Hash,
} from 'lucide-react-native';
import { api } from '../../api/axiosConfig';
import { showSuccess, showError } from '../../components/feedback';
import { toPersianNumbers } from '../../utils/date/jalaliHelper';
import { FONT_FAMILY } from '../../theme/typography';
import { radius, spacing } from '../../theme/tokens';

export const IRAN_PROVINCES = [
  'آذربایجان شرقی',
  'آذربایجان غربی',
  'اردبیل',
  'اصفهان',
  'البرز',
  'ایلام',
  'بوشهر',
  'تهران',
  'چهارمحال و بختیاری',
  'خراسان جنوبی',
  'خراسان رضوی',
  'خراسان شمالی',
  'خوزستان',
  'زنجان',
  'سمنان',
  'سیستان و بلوچستان',
  'فارس',
  'قزوین',
  'قم',
  'کردستان',
  'کرمان',
  'کرمانشاه',
  'کهگیلویه و بویراحمد',
  'گلستان',
  'گیلان',
  'لرستان',
  'مازندران',
  'مرکزی',
  'هرمزگان',
  'همدان',
  'یزد',
];

export interface InServiceCourseItem {
  _id: string;
  province: string;
  city?: string;
  title: string;
  courseCode?: string;
  durationHours?: number;
  registrationStatus: 'active' | 'closed' | 'unknown';
  registrationStatusText?: string;
  registrationDeadline?: string;
  registrationNotes?: string;
  examStatus: 'pending' | 'scheduled' | 'completed';
  examDate?: string | null;
  examSlots: string[];
  description?: string;
  updatedAt: string;
}

const InServiceCoursesScreen = ({ navigation }: any) => {
  const { colors, isDark } = useTheme();

  const [courses, setCourses] = useState<InServiceCourseItem[]>([]);
  const [provinces, setProvinces] = useState<string[]>(IRAN_PROVINCES);
  const [teacherProvince, setTeacherProvince] = useState<string>('');
  const [inServiceNotifEnabled, setInServiceNotifEnabled] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active_reg' | 'scheduled_exam'>('all');

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [savingSettings, setSavingSettings] = useState<boolean>(false);
  const [isProvinceModalVisible, setIsProvinceModalVisible] = useState(false);

  const fetchCoursesAndSettings = useCallback(
    async (provOverride?: string, forceRefresh = false) => {
      try {
        const params: any = {};
        const targetProv = provOverride !== undefined ? provOverride : teacherProvince;
        if (targetProv) params.province = targetProv;
        if (searchQuery.trim()) params.search = searchQuery.trim();
        if (statusFilter === 'active_reg') params.registrationStatus = 'active';
        if (statusFilter === 'scheduled_exam') params.examStatus = 'scheduled';

        const res = await api.get('/teacher/in-service/courses', {
          params,
          ...(forceRefresh ? { forceRefresh: true } : {}),
        } as any);

        if (res.data?.success) {
          setCourses(res.data.data || []);

          if (Array.isArray(res.data.provinces) && res.data.provinces.length > 0) {
            setProvinces(res.data.provinces);
          }

          const ts = res.data.teacherSettings;
          if (ts) {
            if (!provOverride && ts.teacherProvince) {
              setTeacherProvince(ts.teacherProvince);
            }
            setInServiceNotifEnabled(ts.inServiceNotificationsEnabled !== false);
          }
        }
      } catch {
        showError('خطا در دریافت لیست دوره‌های ضمن خدمت');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [teacherProvince, searchQuery, statusFilter]
  );

  useEffect(() => {
    fetchCoursesAndSettings();
  }, [fetchCoursesAndSettings]);

  const handleToggleNotification = async () => {
    if (!teacherProvince) {
      setIsProvinceModalVisible(true);
      return;
    }

    const nextValue = !inServiceNotifEnabled;
    setInServiceNotifEnabled(nextValue);
    setSavingSettings(true);
    try {
      const res = await api.put('/teacher/in-service/settings', {
        province: teacherProvince,
        targetProvinceForNotification: teacherProvince,
        inServiceNotificationsEnabled: nextValue,
      });
      if (res.data?.success) {
        showSuccess(
          nextValue
            ? `اعلان دوره‌های ضمن خدمت استان «${teacherProvince}» فعال شد.`
            : `اعلان دوره‌های ضمن خدمت استان «${teacherProvince}» غیرفعال شد.`
        );
      }
    } catch (err: any) {
      setInServiceNotifEnabled(!nextValue);
      showError(err.response?.data?.message || 'خطا در تغییر وضعیت اعلان');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSelectProvince = async (newProv: string) => {
    // اگر استان انتخاب‌شده همین الان فعال است، بدون فراخوانی مجدد فقط مودال بسته می‌شود
    if (newProv === teacherProvince) {
      setIsProvinceModalVisible(false);
      return;
    }

    setSavingSettings(true);
    try {
      const res = await api.put('/teacher/in-service/settings', {
        province: newProv,
        inServiceNotificationsEnabled: inServiceNotifEnabled,
      });
      if (res.data?.success) {
        setTeacherProvince(newProv);
        setIsProvinceModalVisible(false);
        showSuccess(`استان «${newProv}» ثبت و دوره‌های آن بارگذاری شد.`);
        fetchCoursesAndSettings(newProv, true);
      }
    } catch (err: any) {
      showError(err.response?.data?.message || 'خطا در ثبت استان');
    } finally {
      setSavingSettings(false);
    }
  };

  const renderStatusBadge = (course: InServiceCourseItem) => {
    if (course.examDate) {
      return (
        <View
          style={[
            styles.statusBadge,
            { backgroundColor: colors.warningBackground, borderColor: colors.warning },
          ]}
        >
          <Calendar size={12} color={colors.warning} />
          <Text style={[styles.statusBadgeText, { color: colors.warning }]}>
            تاریخ آزمون اعلام شد
          </Text>
        </View>
      );
    }
    if (course.registrationStatus === 'active') {
      return (
        <View
          style={[
            styles.statusBadge,
            { backgroundColor: colors.successBackground, borderColor: colors.success },
          ]}
        >
          <View style={[styles.pulseDot, { backgroundColor: colors.success }]} />
          <Text style={[styles.statusBadgeText, { color: colors.success }]}>ثبت‌نام فعال</Text>
        </View>
      );
    }
    if (course.registrationStatus === 'closed') {
      return (
        <View
          style={[
            styles.statusBadge,
            { backgroundColor: colors.errorBackground, borderColor: colors.error },
          ]}
        >
          <Text style={[styles.statusBadgeText, { color: colors.error }]}>
            مهلت ثبت‌نام پایان یافت
          </Text>
        </View>
      );
    }
    return (
      <View
        style={[
          styles.statusBadge,
          { backgroundColor: colors.infoBackground, borderColor: colors.info },
        ]}
      >
        <Text style={[styles.statusBadgeText, { color: colors.info }]}>
          در انتظار اعلام تاریخ آزمون
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
      edges={['top', 'bottom']}
    >
      {/* هدر استاندارد سبک اکستنشن */}
      <View
        style={[
          styles.header,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <TouchableOpacity
          style={[styles.backBtn, { backgroundColor: colors.surfaceVariant }]}
          onPress={() => navigation.goBack()}
          activeOpacity={0.75}
        >
          <ChevronRight size={22} color={colors.text} />
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            دوره‌های ضمن خدمت
          </Text>
          <Text style={[styles.headerSubtitle, { color: colors.textLight }]}>
            {teacherProvince
              ? `استان ${teacherProvince}`
              : 'اطلاع‌رسانی و زمان‌بندی دوره‌ها'}
          </Text>
        </View>

        <View style={{ width: 38 }} />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchCoursesAndSettings(undefined, true);
              }}
              colors={[colors.primary]}
            />
          }
        >
          {/* ۱. دکمه ثبت/انتخاب استان پایین هدر */}
          <TouchableOpacity
            style={[
              styles.provinceSelectorCard,
              styles.softShadow,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
            onPress={() => setIsProvinceModalVisible(true)}
            activeOpacity={0.8}
          >
            <View style={styles.provinceSelectorRight}>
              <View style={[styles.provinceIconWrap, { backgroundColor: colors.primaryLight }]}>
                <MapPin size={18} color={colors.primary} />
              </View>
              <View style={styles.provinceTextCol}>
                <Text style={[styles.provinceSelectorLabel, { color: colors.textLight }]}>
                  استان ثبت‌شده برای نمایش دوره‌ها
                </Text>
                <Text style={[styles.provinceSelectorValue, { color: colors.text }]}>
                  {teacherProvince || 'ثبت و انتخاب استان'}
                </Text>
              </View>
            </View>

            <View style={[styles.changeProvincePill, { backgroundColor: colors.primaryLight }]}>
              <Text style={[styles.changeProvincePillText, { color: colors.primary }]}>
                {teacherProvince ? 'تغییر استان' : 'انتخاب استان'}
              </Text>
              <ChevronLeft size={14} color={colors.primary} />
            </View>
          </TouchableOpacity>

          {/* ۲. تیک فعال/غیرفعال‌سازی اعلان ضمن خدمت (پیش‌فرض فعال) */}
          <TouchableOpacity
            style={[
              styles.notifToggleCard,
              styles.softShadow,
              {
                backgroundColor: colors.surface,
                borderColor: inServiceNotifEnabled ? colors.primarySoft : colors.border,
              },
            ]}
            onPress={handleToggleNotification}
            activeOpacity={0.8}
            disabled={savingSettings}
          >
            <View
              style={[
                styles.checkboxBox,
                {
                  borderColor: inServiceNotifEnabled ? colors.primary : colors.textMuted,
                  backgroundColor: inServiceNotifEnabled ? colors.primary : 'transparent',
                },
              ]}
            >
              {inServiceNotifEnabled ? <Check size={14} color={colors.textOnPrimary} /> : null}
            </View>

            <View style={styles.notifTextCol}>
              <View style={styles.notifTitleRow}>
                <Bell
                  size={15}
                  color={inServiceNotifEnabled ? colors.primary : colors.textLight}
                />
                <Text style={[styles.notifTitleText, { color: colors.text }]}>
                  دریافت اعلان دوره‌های ضمن خدمت
                </Text>
              </View>
              <Text style={[styles.notifHintText, { color: colors.textLight }]}>
                {teacherProvince
                  ? `اطلاع‌رسانی دوره‌های جدید، ثبت‌نام و زمان آزمون برای استان ${teacherProvince}`
                  : 'با انتخاب استان و فعال بودن این گزینه، اعلان دوره‌ها برای شما ارسال می‌شود.'}
              </Text>
            </View>
          </TouchableOpacity>

          {/* ۳. جستجو و تب‌های کپسولی وضعیت */}
          <View
            style={[
              styles.searchAndFilterCard,
              styles.softShadow,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View
              style={[
                styles.searchInputRow,
                { backgroundColor: colors.surfaceVariant, borderColor: colors.border },
              ]}
            >
              <Search size={18} color={colors.textLight} />
              <TextInput
                style={[styles.searchInput, { color: colors.text }]}
                placeholder="جستجوی نام دوره یا کد دوره ضمن خدمت..."
                placeholderTextColor={colors.textLight}
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <X size={16} color={colors.textLight} />
                </TouchableOpacity>
              )}
            </View>

            <View style={[styles.segmentedContainer, { backgroundColor: colors.surfaceVariant }]}>
              {[
                { id: 'all', label: 'همه دوره‌ها' },
                { id: 'active_reg', label: 'ثبت‌نام فعال' },
                { id: 'scheduled_exam', label: 'دارای تاریخ آزمون' },
              ].map((tab) => {
                const active = statusFilter === tab.id;
                return (
                  <TouchableOpacity
                    key={tab.id}
                    style={[
                      styles.segmentedTab,
                      active && [styles.softShadow, { backgroundColor: colors.primary }],
                    ]}
                    onPress={() => setStatusFilter(tab.id as any)}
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

          {/* ۴. لیست دوره‌ها با نمایش مستقیم تمام جزئیات */}
          {loading ? (
            <View style={styles.centerLoading}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={[styles.loadingText, { color: colors.textLight }]}>
                در حال دریافت دوره‌های ضمن خدمت...
              </Text>
            </View>
          ) : courses.length === 0 ? (
            <View
              style={[
                styles.emptyCard,
                styles.softShadow,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={[styles.emptyIconCircle, { backgroundColor: colors.primaryLight }]}>
                <BookOpen size={28} color={colors.primary} />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                دوره‌ای برای استان «{teacherProvince || 'انتخاب‌شده'}» یافت نشد
              </Text>
              <Text style={[styles.emptySubtitle, { color: colors.textLight }]}>
                به محض اعلام دوره جدید ضمن خدمت در این استان، در این صفحه و تقویم شما قرار می‌گیرد.
              </Text>
            </View>
          ) : (
            courses.map((course) => (
              <View
                key={course._id}
                style={[
                  styles.courseCard,
                  styles.softShadow,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.courseCardHeader}>
                  {renderStatusBadge(course)}
                  <View style={[styles.provinceTag, { backgroundColor: colors.primaryLight }]}>
                    <MapPin size={12} color={colors.primary} />
                    <Text style={[styles.provinceTagText, { color: colors.primary }]}>
                      {course.province}
                      {course.city ? ` • ${course.city}` : ''}
                    </Text>
                  </View>
                </View>

                <Text style={[styles.courseTitle, { color: colors.text }]}>{course.title}</Text>

                {/* جزئیات کامل مستقیم در کارت اصلی */}
                <View
                  style={[
                    styles.detailsBox,
                    { backgroundColor: colors.background, borderColor: colors.border },
                  ]}
                >
                  <View style={styles.detailRow}>
                    <View style={styles.detailLabelWrap}>
                      <Hash size={13} color={colors.textLight} />
                      <Text style={[styles.detailLabel, { color: colors.textLight }]}>
                        کد دوره:
                      </Text>
                    </View>
                    <Text style={[styles.detailValue, { color: colors.text }]}>
                      {course.courseCode ? toPersianNumbers(course.courseCode) : 'در انتظار اعلام'}
                    </Text>
                  </View>

                  <View style={styles.detailRow}>
                    <View style={styles.detailLabelWrap}>
                      <Clock size={13} color={colors.textLight} />
                      <Text style={[styles.detailLabel, { color: colors.textLight }]}>
                        مدت دوره:
                      </Text>
                    </View>
                    <Text style={[styles.detailValue, { color: colors.text }]}>
                      {course.durationHours
                        ? `${toPersianNumbers(course.durationHours)} ساعت آموزشی`
                        : 'اعلام در بخشنامه'}
                    </Text>
                  </View>

                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textLight }]}>
                      وضعیت ثبت‌نام:
                    </Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>
                      {course.registrationStatusText ||
                        (course.registrationStatus === 'active'
                          ? 'ثبت‌نام فعال در سامانه LTMS'
                          : course.registrationStatus === 'closed'
                          ? 'پایان‌یافته'
                          : 'در انتظار اعلام')}
                    </Text>
                  </View>

                  {course.registrationDeadline ? (
                    <View style={styles.detailRow}>
                      <Text style={[styles.detailLabel, { color: colors.textLight }]}>
                        مهلت ثبت‌نام:
                      </Text>
                      <Text style={[styles.detailValue, { color: colors.text }]}>
                        {toPersianNumbers(course.registrationDeadline)}
                      </Text>
                    </View>
                  ) : null}

                  <View style={styles.detailRow}>
                    <View style={styles.detailLabelWrap}>
                      <Calendar
                        size={13}
                        color={course.examDate ? colors.warning : colors.primary}
                      />
                      <Text style={[styles.detailLabel, { color: colors.textLight }]}>
                        تاریخ آزمون:
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.detailValue,
                        { color: course.examDate ? colors.warning : colors.primary },
                      ]}
                    >
                      {course.examDate
                        ? toPersianNumbers(course.examDate)
                        : 'در انتظار اعلام رسمی'}
                    </Text>
                  </View>
                </View>

                {course.examSlots && course.examSlots.length > 0 && (
                  <View
                    style={[
                      styles.slotsSection,
                      {
                        backgroundColor: colors.warningBackground,
                        borderColor: colors.warning,
                      },
                    ]}
                  >
                    <Text style={[styles.slotsTitle, { color: colors.text }]}>
                      بازه‌های ساعتی برگزاری آزمون:
                    </Text>
                    <View style={styles.slotsWrap}>
                      {course.examSlots.map((slot, sIdx) => (
                        <View
                          key={sIdx}
                          style={[
                            styles.slotBadge,
                            { backgroundColor: colors.surface, borderColor: colors.warning },
                          ]}
                        >
                          <Clock size={11} color={colors.warning} />
                          <Text style={[styles.slotBadgeText, { color: colors.text }]}>
                            {toPersianNumbers(slot)}
                          </Text>
                        </View>
                      ))}
                    </View>
                  </View>
                )}

                {course.description || course.registrationNotes ? (
                  <View
                    style={[
                      styles.notesBox,
                      {
                        backgroundColor: isDark ? colors.surfaceVariant : colors.surfaceSubtle,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Text style={[styles.notesTitle, { color: colors.text }]}>توضیحات:</Text>
                    <Text style={[styles.descriptionText, { color: colors.textSecondary }]}>
                      {course.description || course.registrationNotes}
                    </Text>
                  </View>
                ) : null}

                {course.examDate && course.province === teacherProvince && (
                  <View
                    style={[
                      styles.calendarSyncNote,
                      {
                        backgroundColor: colors.successBackground,
                        borderColor: colors.success,
                      },
                    ]}
                  >
                    <Info size={15} color={colors.success} />
                    <Text style={[styles.calendarSyncNoteText, { color: colors.success }]}>
                      تاریخ آزمون این دوره به صورت خودکار در تقویم شما ثبت شده است.
                    </Text>
                  </View>
                )}
              </View>
            ))
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* مودال انتخاب/تغییر استان */}
      <Modal
        visible={isProvinceModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsProvinceModalVisible(false)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: colors.backdrop }]}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                maxHeight: '80%',
              },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalHeaderTitle, { color: colors.text }]}>
                انتخاب استان
              </Text>
              <TouchableOpacity
                onPress={() => setIsProvinceModalVisible(false)}
                style={[styles.closeBtn, { backgroundColor: colors.surfaceVariant }]}
              >
                <X size={18} color={colors.text} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.modalHint, { color: colors.textLight }]}>
              با انتخاب استان، دوره‌های ضمن خدمت و اعلان‌ها بر اساس استان انتخابی فیلتر می‌شوند:
            </Text>

            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.provincesModalGrid}>
                {provinces.map((prov) => {
                  const isOwn = teacherProvince === prov;
                  return (
                    <TouchableOpacity
                      key={prov}
                      style={[
                        styles.provinceModalChip,
                        {
                          backgroundColor: isOwn ? colors.primary : colors.surfaceVariant,
                          borderColor: isOwn ? colors.primary : colors.border,
                        },
                      ]}
                      onPress={() => handleSelectProvince(prov)}
                      disabled={savingSettings}
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[
                          styles.provinceModalChipText,
                          { color: isOwn ? colors.textOnPrimary : colors.text },
                        ]}
                      >
                        {prov}
                      </Text>
                      {isOwn && <Check size={14} color={colors.textOnPrimary} />}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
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
  backBtn: {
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
    fontSize: 16.5,
    fontFamily: FONT_FAMILY.bold,
    textAlign: 'center',
  },
  headerSubtitle: {
    fontSize: 11.5,
    fontFamily: FONT_FAMILY.regular,
    textAlign: 'center',
    marginTop: 2,
  },
  scrollContent: {
    padding: spacing.base,
    paddingBottom: 40,
    gap: spacing.md,
  },
  provinceSelectorCard: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.base,
    gap: spacing.sm,
  },
  provinceSelectorRight: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
  },
  provinceIconWrap: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  provinceTextCol: {
    flex: 1,
    alignItems: 'flex-end',
    gap: 2,
  },
  provinceSelectorLabel: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.regular,
    textAlign: 'right',
  },
  provinceSelectorValue: {
    fontSize: 14.5,
    fontFamily: FONT_FAMILY.bold,
    textAlign: 'right',
  },
  changeProvincePill: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.full,
  },
  changeProvincePillText: {
    fontSize: 11.5,
    fontFamily: FONT_FAMILY.bold,
  },
  notifToggleCard: {
    flexDirection: 'row-reverse',
    alignItems: 'flex-start',
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.base,
    gap: spacing.md,
  },
  checkboxBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  notifTextCol: {
    flex: 1,
    alignItems: 'flex-end',
    gap: 4,
  },
  notifTitleRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
  },
  notifTitleText: {
    fontSize: 13.5,
    fontFamily: FONT_FAMILY.bold,
    textAlign: 'right',
  },
  notifHintText: {
    fontSize: 11.5,
    fontFamily: FONT_FAMILY.regular,
    lineHeight: 19,
    textAlign: 'right',
  },
  searchAndFilterCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.md,
  },
  searchInputRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    fontFamily: FONT_FAMILY.regular,
    textAlign: 'right',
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
    fontSize: 12,
  },
  centerLoading: {
    paddingVertical: 50,
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    fontFamily: FONT_FAMILY.medium,
  },
  emptyCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm,
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  emptyTitle: {
    fontSize: 15,
    fontFamily: FONT_FAMILY.bold,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.regular,
    textAlign: 'center',
    lineHeight: 20,
  },
  courseCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.base,
    gap: spacing.md,
  },
  courseCardHeader: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  statusBadge: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.bold,
  },
  pulseDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  provinceTag: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  provinceTagText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.medium,
  },
  courseTitle: {
    fontSize: 15,
    fontFamily: FONT_FAMILY.bold,
    lineHeight: 24,
    textAlign: 'right',
  },
  detailsBox: {
    borderRadius: radius.base,
    borderWidth: 1,
    padding: spacing.md,
    gap: 8,
  },
  detailRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  detailLabelWrap: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 5,
  },
  detailLabel: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.regular,
    textAlign: 'right',
  },
  detailValue: {
    fontSize: 12.5,
    fontFamily: FONT_FAMILY.bold,
    textAlign: 'left',
    fontVariant: ['tabular-nums'],
    flexShrink: 1,
  },
  slotsSection: {
    borderRadius: radius.md,
    borderWidth: 1,
    padding: spacing.md,
    gap: 8,
  },
  slotsTitle: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.bold,
    textAlign: 'right',
  },
  slotsWrap: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 6,
  },
  slotBadge: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  slotBadgeText: {
    fontSize: 11.5,
    fontFamily: FONT_FAMILY.medium,
    fontVariant: ['tabular-nums'],
  },
  notesBox: {
    borderRadius: radius.md,
    borderWidth: 1,
    padding: spacing.md,
    gap: 4,
  },
  notesTitle: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.bold,
    textAlign: 'right',
  },
  descriptionText: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.regular,
    lineHeight: 20,
    textAlign: 'right',
  },
  calendarSyncNote: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  calendarSyncNoteText: {
    flex: 1,
    fontSize: 11.5,
    fontFamily: FONT_FAMILY.medium,
    textAlign: 'right',
    lineHeight: 19,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    width: '100%',
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.lg,
  },
  modalHeader: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  modalHeaderTitle: {
    fontSize: 16,
    fontFamily: FONT_FAMILY.bold,
    textAlign: 'right',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalHint: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.regular,
    lineHeight: 20,
    textAlign: 'right',
    marginBottom: spacing.md,
  },
  provincesModalGrid: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 8,
    paddingBottom: spacing.sm,
  },
  provinceModalChip: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  provinceModalChipText: {
    fontSize: 12.5,
    fontFamily: FONT_FAMILY.medium,
  },
});

export default InServiceCoursesScreen;
