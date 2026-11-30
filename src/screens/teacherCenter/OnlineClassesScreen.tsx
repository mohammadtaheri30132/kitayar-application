import React, { useState, useEffect, useCallback, useRef, memo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Modal,
  TextInput,
  Linking,
  Image,
  Clipboard,
  Share,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useTheme } from '../../context/ThemeContext';
import { api } from '../../api/axiosConfig';
import { showSuccess, showError, showWarning, showConfirm } from '../../components/feedback';
import { FONT_FAMILY } from '../../theme/typography';
import { formatPersianDate, toPersianDigits } from '../../utils/persianDate';
import {
  ChevronRight,
  Video,
  Plus,
  Calendar,
  Clock,
  Users,
  ExternalLink,
  Settings,
  CheckCircle2,
  XCircle,
  AlertCircle,
  User,
  BookOpen,
  DollarSign,
  ShieldCheck,
  ChevronLeft,
  Copy,
  Share2,
  Laptop,
  Check,
  MessageSquare,
} from 'lucide-react-native';

/** Countdown timer showing minutes:seconds until waitingExpiresAt */
const PendingCountdown = memo(({ expiresAt, colors }: { expiresAt?: string; colors: any }) => {
  const [secsLeft, setSecsLeft] = useState(() => {
    if (!expiresAt) return 0;
    return Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));
  });

  useEffect(() => {
    if (!expiresAt) return;
    const id = setInterval(() => {
      setSecsLeft(Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000)));
    }, 1000);
    return () => clearInterval(id);
  }, [expiresAt]);

  if (!expiresAt || secsLeft <= 0) return null;
  const mins = Math.floor(secsLeft / 60).toString().padStart(2, '0');
  const secs = (secsLeft % 60).toString().padStart(2, '0');
  const isUrgent = secsLeft < 300; // last 5 min
  return (
    <View style={{ flexDirection: 'row-reverse', alignItems: 'center', marginTop: 10, gap: 6, backgroundColor: isUrgent ? '#fef2f2' : '#fffbeb', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: isUrgent ? '#fca5a5' : '#fde68a' }}>
      <Clock size={14} color={isUrgent ? '#dc2626' : '#d97706'} />
      <Text style={{ fontFamily: 'Vazirmatn-Medium', fontSize: 12, color: isUrgent ? '#dc2626' : '#d97706', fontVariant: ['tabular-nums'] }}>
        {`${mins}:${secs}`} مانده برای پاسخ
      </Text>
    </View>
  );
});

export const OnlineClassesScreen: React.FC = () => {
  const { colors, isDark } = useTheme();
  const navigation = useNavigation<any>();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Rules Modal State
  const [rulesModalVisible, setRulesModalVisible] = useState(false);
  const [rulesAccepted, setRulesAccepted] = useState(false);
  const [selectedClassForRules, setSelectedClassForRules] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'pending' | 'upcoming' | 'history'>('pending');

  const [pendingBookings, setPendingBookings] = useState<any[]>([]);
  const [upcomingBookings, setUpcomingBookings] = useState<any[]>([]);
  const [historyBookings, setHistoryBookings] = useState<any[]>([]);

  // Action states
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [webLinkLoadingId, setWebLinkLoadingId] = useState<string | null>(null);
  const [copiedBookingId, setCopiedBookingId] = useState<string | null>(null);
  const webLinkCache = useRef<Record<string, string>>({});

  // Rejection modal
  const [rejectModalVisible, setRejectModalVisible] = useState(false);
  const [rejectingBookingId, setRejectingBookingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const fetchBookings = async () => {
    try {
      setFetchError(null);
      const [pendingRes, upcomingRes, historyRes] = await Promise.allSettled([
        api.get('/teacher/center/class-requests?tab=pending'),
        api.get('/teacher/center/class-requests?tab=upcoming'),
        api.get('/teacher/center/class-requests?tab=history'),
      ]);

      let anySucceeded = false;
      if (pendingRes.status === 'fulfilled' && pendingRes.value.data?.success) {
        setPendingBookings(pendingRes.value.data.data || []);
        anySucceeded = true;
      }
      if (upcomingRes.status === 'fulfilled' && upcomingRes.value.data?.success) {
        setUpcomingBookings(upcomingRes.value.data.data || []);
        anySucceeded = true;
      }
      if (historyRes.status === 'fulfilled' && historyRes.value.data?.success) {
        setHistoryBookings(historyRes.value.data.data || []);
        anySucceeded = true;
      }
      if (!anySucceeded) {
        setFetchError('خطا در دریافت لیست کلاس‌ها از سرور. اتصال اینترنت خود را بررسی کنید.');
      }
    } catch (err: any) {
      console.error('Error fetching teacher class bookings:', err);
      setFetchError('خطا در دریافت لیست کلاس‌ها از سرور.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchBookings();
    }, [])
  );

  const handleRefresh = () => {
    setRefreshing(true);
    fetchBookings();
  };

  const handleAcceptRequest = async (id: string) => {
    try {
      setProcessingId(id);
      const res = await api.post(`/teacher/center/class-requests/${id}/accept`);
      if (res.data?.success) {
        showSuccess('کلاس با موفقیت تایید شد و لینک جلسه فعال گردید.');
        fetchBookings();
        setActiveTab('upcoming');
      }
    } catch (err: any) {
      showError(err.response?.data?.message || 'خطا در تایید کلاس');
    } finally {
      setProcessingId(null);
    }
  };

  const openRejectModal = (id: string) => {
    setRejectingBookingId(id);
    setRejectReason('');
    setRejectModalVisible(true);
  };

  const handleConfirmReject = async () => {
    if (!rejectingBookingId) return;

    try {
      setProcessingId(rejectingBookingId);
      const res = await api.post(`/teacher/center/class-requests/${rejectingBookingId}/reject`, {
        reason: rejectReason.trim() || 'عدم امکان برگزاری در زمان درخواستی',
      });

      if (res.data?.success) {
        showSuccess('درخواست کلاس رد شد و وجه آزمایشی به دانش‌آموز بازگردانده شد.');
        setRejectModalVisible(false);
        setRejectingBookingId(null);
        fetchBookings();
      }
    } catch (err: any) {
      showError(err.response?.data?.message || 'خطا در رد درخواست');
    } finally {
      setProcessingId(null);
    }
  };

  const handleCompleteClass = (id: string, topic: string) => {
    showConfirm({
      title: 'پایان کلاس و تسویه حساب',
      message: `آیا از پایان یافتن کلاس «${topic}» اطمینان دارید؟ با تایید، درآمد کلاس به کیف پول شما واریز خواهد شد.`,
      confirmText: 'بله، پایان کلاس',
      cancelText: 'انصراف',
      onConfirm: async () => {
        try {
          setProcessingId(id);
          const res = await api.post(`/teacher/center/class-requests/${id}/complete`);
          if (res.data?.success) {
            showSuccess('کلاس پایان یافت و درآمد به کیف پول شما اضافه شد.');
            fetchBookings();
            setActiveTab('history');
          }
        } catch (err: any) {
          showError(err.response?.data?.message || 'خطا در پایان کلاس');
        } finally {
          setProcessingId(null);
        }
      },
    });
  };

  const handleJoinClass = (item: any) => {
    // Lock check: unlock 5 minutes before scheduled start
    if (item.scheduledAt) {
      const scheduledTime = new Date(item.scheduledAt).getTime();
      const unlockTime = scheduledTime - 5 * 60 * 1000;
      const now = Date.now();
      if (now < unlockTime) {
        const remainingMinutes = Math.ceil((unlockTime - now) / 60000);
        showError(`کلاس ۵ دقیقه قبل از زمان مقرر باز می‌شود (${toPersianDigits(remainingMinutes)} دقیقه باقی‌مانده)`);
        return;
      }
    }

    if (!rulesAccepted) {
      setSelectedClassForRules(item);
      setRulesModalVisible(true);
      return;
    }

    proceedToLiveClassroom(item);
  };

  const proceedToLiveClassroom = (item: any) => {
    navigation.navigate('LiveClassroomScreen', {
      sessionId: item._id,
      bookingCode: item.bookingCode,
      title: item.topic || item.subjectName || 'کلاس آنلاین رفع اشکال',
    });
  };

  const handleOpenStudentChat = (item: any) => {
    navigation.navigate('TeacherChatScreen', {
      bookingId: item._id,
      title: `گفتگو با ${item.studentId?.fullName || item.studentName || 'دانش‌آموز'}`,
    });
  };

  const getTeacherWebLink = async (bookingId: string): Promise<string | null> => {
    if (webLinkCache.current[bookingId]) {
      return webLinkCache.current[bookingId];
    }
    try {
      setWebLinkLoadingId(bookingId);
      const res = await api.post(`/classroom/rooms/${bookingId}/token`, {
        clientPlatform: Platform.OS,
        linkOnly: true,
        requestedRole: 'teacher',
      });
      const url = res.data?.data?.webJoinUrl || res.data?.data?.directUrl;
      if (url) {
        webLinkCache.current[bookingId] = url;
        return url;
      }
      showError('دریافت لینک ورود در مرورگر ناموفق بود.');
      return null;
    } catch (err: any) {
      showError(err.response?.data?.message || 'امکان دریافت لینک وب وجود ندارد.');
      return null;
    } finally {
      setWebLinkLoadingId(null);
    }
  };

  const handleCopyWebLink = async (item: any) => {
    const url = await getTeacherWebLink(item._id);
    if (!url) return;
    Clipboard.setString(url);
    setCopiedBookingId(item._id);
    showSuccess('لینک اختصاصی کلاس کپی شد؛ برای ورود از مرورگر لپ‌تاپ استفاده کنید.');
    setTimeout(() => {
      setCopiedBookingId((prev) => (prev === item._id ? null : prev));
    }, 2500);
  };

  const handleShareWebLink = async (item: any) => {
    const url = await getTeacherWebLink(item._id);
    if (!url) return;
    try {
      await Share.share({
        message: `لینک اختصاصی ورود به کلاس آنلاین «${item.topic || item.subjectName || 'کیتایار'}» در مرورگر:\n${url}`,
      });
    } catch {}
  };

  const formatScheduledDate = (isoString: string) => {
    return formatPersianDate(isoString);
  };

  const renderStatusBadge = (status: string, item?: any) => {
    if (item?.teacherNoShow || item?.cancellationReason === 'عدم حضور معلم') {
      return (
        <View style={[styles.statusBadge, { backgroundColor: '#fee2e2', borderColor: '#fca5a5' }]}>
          <AlertCircle size={12} color="#dc2626" />
          <Text style={[styles.statusBadgeText, { color: '#b91c1c' }]}>عدم حضور دبیر (جریمه)</Text>
        </View>
      );
    }
    switch (status) {
      case 'paid_pending_teacher':
        return (
          <View style={[styles.statusBadge, { backgroundColor: '#fef3c7', borderColor: '#fde68a' }]}>
            <Clock size={12} color="#b45309" />
            <Text style={[styles.statusBadgeText, { color: '#b45309' }]}>در انتظار تایید شما</Text>
          </View>
        );
      case 'confirmed':
        return (
          <View style={[styles.statusBadge, { backgroundColor: '#dcfce7', borderColor: '#bbf7d0' }]}>
            <CheckCircle2 size={12} color="#15803d" />
            <Text style={[styles.statusBadgeText, { color: '#15803d' }]}>تایید شده / آماده ورود</Text>
          </View>
        );
      case 'in_progress':
        return (
          <View style={[styles.statusBadge, { backgroundColor: colors.successBackground, borderColor: colors.success }]}>
            <Video size={12} color={colors.success} />
            <Text style={[styles.statusBadgeText, { color: colors.success }]}>در حال برگزاری</Text>
          </View>
        );
      case 'completed':
        return (
          <View style={[styles.statusBadge, { backgroundColor: colors.infoBackground, borderColor: colors.border }]}>
            <ShieldCheck size={12} color={colors.info} />
            <Text style={[styles.statusBadgeText, { color: colors.info }]}>
              {item?.settlementStatus === 'approved' || item?.settlementStatus === 'paid'
                ? 'پایان یافته • تسویه شده'
                : item?.settlementStatus === 'pending_admin_approval' || item?.settlementStatus === 'under_review'
                ? 'پایان یافته • در انتظار تسویه'
                : 'پایان یافته'}
            </Text>
          </View>
        );
      case 'cancelled':
        return (
          <View style={[styles.statusBadge, { backgroundColor: colors.surfaceVariant, borderColor: colors.border }]}>
            <Text style={[styles.statusBadgeText, { color: colors.textLight }]}>لغو شده</Text>
          </View>
        );
      case 'expired':
        return (
          <View style={[styles.statusBadge, { backgroundColor: colors.surfaceVariant, borderColor: colors.border }]}>
            <Text style={[styles.statusBadgeText, { color: colors.textLight }]}>منقضی شده</Text>
          </View>
        );
      case 'rejected':
      case 'refunded':
        return (
          <View style={[styles.statusBadge, { backgroundColor: '#fee2e2', borderColor: '#fecaca' }]}>
            <XCircle size={12} color="#b91c1c" />
            <Text style={[styles.statusBadgeText, { color: '#b91c1c' }]}>رد شده / عودت وجه</Text>
          </View>
        );
      default:
        return (
          <View style={[styles.statusBadge, { backgroundColor: '#f1f5f9', borderColor: '#e2e8f0' }]}>
            <Text style={[styles.statusBadgeText, { color: '#475569' }]}>{status}</Text>
          </View>
        );
    }
  };

  const currentList =
    activeTab === 'pending'
      ? pendingBookings
      : activeTab === 'upcoming'
      ? upcomingBookings
      : historyBookings;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()} activeOpacity={0.7}>
          <ChevronRight size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>مدیریت کلاس‌های آنلاین</Text>
        <TouchableOpacity
          style={[styles.settingsBtn, { backgroundColor: isDark ? '#1e293b' : '#f1f5f9' }]}
          onPress={() => navigation.navigate('OnlineClassSettingsScreen')}
          activeOpacity={0.8}
        >
          <Settings size={20} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Segmented Tabs */}
      <View style={[styles.tabsRow, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'history' && [styles.tabBtnActive, { borderBottomColor: colors.primary }]]}
          onPress={() => setActiveTab('history')}
          activeOpacity={0.8}
        >
          <Text style={[styles.tabBtnText, { color: activeTab === 'history' ? colors.primary : colors.textLight }]}>
            تاریخچه ({historyBookings.length.toLocaleString('fa-IR')})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'upcoming' && [styles.tabBtnActive, { borderBottomColor: colors.primary }]]}
          onPress={() => setActiveTab('upcoming')}
          activeOpacity={0.8}
        >
          <Text style={[styles.tabBtnText, { color: activeTab === 'upcoming' ? colors.primary : colors.textLight }]}>
            کلاس‌های آینده ({upcomingBookings.length.toLocaleString('fa-IR')})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'pending' && [styles.tabBtnActive, { borderBottomColor: colors.primary }]]}
          onPress={() => setActiveTab('pending')}
          activeOpacity={0.8}
        >
          <Text style={[styles.tabBtnText, { color: activeTab === 'pending' ? colors.primary : colors.textLight }]}>
            درخواست‌های جدید ({pendingBookings.length.toLocaleString('fa-IR')})
          </Text>
          {pendingBookings.length > 0 && <View style={styles.tabBadgeDot} />}
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.textLight }]}>در حال بارگذاری لیست کلاس‌ها...</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={[colors.primary]} />}
        >
          {/* Quick Create Virtual Class CTA */}
          <TouchableOpacity
            style={[styles.createVirtualCta, { backgroundColor: colors.primary }]}
            onPress={() => navigation.navigate('CreateVirtualClassScreen')}
            activeOpacity={0.85}
          >
            <Plus size={18} color={colors.card} style={{ marginStart: 6 }} />
            <Text style={styles.createVirtualCtaText}>ایجاد کلاس مجازی جدید و دعوت دانش‌آموزان</Text>
          </TouchableOpacity>

          {/* Quick Notice Banner if settings can be adjusted */}
          <TouchableOpacity
            style={[styles.settingsNoticeCard, { backgroundColor: colors.infoBackground, borderColor: colors.border }]}
            onPress={() => navigation.navigate('OnlineClassSettingsScreen')}
            activeOpacity={0.85}
          >
            <ChevronLeft size={18} color={colors.info} />
            <View style={styles.settingsNoticeTextCol}>
              <Text style={[styles.settingsNoticeTitle, { color: colors.text }]}>
                تنظیم برنامه زمانی هفتگی و نرخ جلسات
              </Text>
              <Text style={[styles.settingsNoticeSub, { color: colors.info }]}>
                مدیریت بازه‌های آزاد هفتگی، دروس تخصصی و شهریه پایه کلاس آنلاین
              </Text>
            </View>
            <Settings size={22} color={colors.info} style={{ marginStart: 8 }} />
          </TouchableOpacity>

          {fetchError && (
            <View style={[styles.errorBanner, { backgroundColor: colors.errorBackground, borderColor: colors.error }]}>
              <Text style={[styles.errorBannerText, { color: colors.error }]}>{fetchError}</Text>
              <TouchableOpacity
                style={[styles.retryBtn, { backgroundColor: colors.error }]}
                onPress={fetchBookings}
              >
                <Text style={styles.retryBtnText}>تلاش مجدد</Text>
              </TouchableOpacity>
            </View>
          )}

          {currentList.length === 0 ? (
            <View style={[styles.emptyCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Video size={48} color={colors.textLight} opacity={0.5} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                {activeTab === 'pending'
                  ? 'هیچ درخواست کلاس در انتظار تایید وجود ندارد'
                  : activeTab === 'upcoming'
                  ? 'هیچ کلاس تاییدشده یا در پیش‌رویی ندارید'
                  : 'تاریخچه کلاسی ثبت نشده است'}
              </Text>
              <Text style={[styles.emptySub, { color: colors.textLight }]}>
                {activeTab === 'pending'
                  ? 'به محض اینکه دانش‌آموز کلاسی رزرو کند در این بخش نمایش داده خواهد شد.'
                  : 'کلاس‌های تایید شده در زمان مقرر لینک ورود را فعال خواهند کرد.'}
              </Text>
            </View>
          ) : (
            currentList.map((item) => {
              const dt = formatScheduledDate(item.scheduledAt);
              const isProcessing = processingId === item._id;
              const earnings = item.pricing?.teacherEarnings || 0;
              const isTeacherInvite = item.source === 'teacher_invitation';
              const studentName = isTeacherInvite
                ? `${toPersianDigits(item.invitedStudents?.length || item.members?.length || 0)} دانش‌آموز دعوت‌شده`
                : item.studentId?.fullName || 'دانش‌آموز';
              const capacity = item.capacity || 1;
              const canJoin =
                ['confirmed', 'in_progress'].includes(item.status) && item.canJoinLive !== false;

              return (
                <View
                  key={item._id}
                  style={[styles.bookingCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                >
                  {/* Top Row: Status badge & Booking Code + Source */}
                  <View style={styles.bookingCardHeader}>
                    <View style={styles.codeSourceWrap}>
                      <Text style={[styles.bookingCode, { color: colors.textLight }]}>
                        کد: {item.bookingCode}
                      </Text>
                      <View
                        style={[
                          styles.sourceChip,
                          {
                            backgroundColor: isTeacherInvite ? colors.infoBackground : colors.surfaceVariant,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.sourceChipText,
                            { color: isTeacherInvite ? colors.info : colors.textLight },
                          ]}
                        >
                          {isTeacherInvite ? 'کلاس مجازی معلم' : 'درخواست دانش‌آموز'}
                        </Text>
                      </View>
                    </View>
                    {renderStatusBadge(item.status, item)}
                  </View>

                  {/* Student & Subject row */}
                  <View style={styles.studentRow}>
                    <View style={styles.studentInfoCol}>
                      <Text style={[styles.studentName, { color: colors.text }]}>{studentName}</Text>
                      <Text style={[styles.subjectGrade, { color: colors.primary }]}>
                        {item.subjectName} {item.gradeName ? `• ${item.gradeName}` : ''}
                      </Text>
                    </View>
                    <View style={styles.avatarWrap}>
                      {item.studentId?.avatar ? (
                        <Image source={{ uri: item.studentId.avatar }} style={styles.avatarImg} />
                      ) : (
                        <View style={[styles.avatarPlaceholder, { backgroundColor: isDark ? '#334155' : '#e2e8f0' }]}>
                          <User size={18} color={colors.primary} />
                        </View>
                      )}
                    </View>
                  </View>

                  {/* Topic & Notes */}
                  <View style={[styles.topicBox, { backgroundColor: isDark ? '#0f172a' : '#f8fafc', borderColor: colors.border }]}>
                    <Text style={[styles.topicTitle, { color: colors.text }]}>
                      موضوع: {item.topic}
                    </Text>
                    {item.description ? (
                      <Text style={[styles.topicDesc, { color: colors.textLight }]} numberOfLines={3}>
                        توضیحات دانش‌آموز: {item.description}
                      </Text>
                    ) : null}
                  </View>

                  {/* Metadata Chips: Date, Time, Duration, Capacity */}
                  <View style={styles.metaRow}>
                    <View style={[styles.metaChip, { backgroundColor: isDark ? '#1e293b' : '#f1f5f9' }]}>
                      <Users size={13} color={colors.textLight} />
                      <Text style={[styles.metaChipText, { color: colors.text }]}>
                        {capacity > 1 ? `${capacity.toLocaleString('fa-IR')} نفر (گروهی)` : '۱ نفر (انفرادی)'}
                      </Text>
                    </View>

                    <View style={[styles.metaChip, { backgroundColor: isDark ? '#1e293b' : '#f1f5f9' }]}>
                      <Clock size={13} color={colors.textLight} />
                      <Text style={[styles.metaChipText, { color: colors.text }]}>
                        {item.durationMinutes?.toLocaleString('fa-IR')} دقیقه
                      </Text>
                    </View>

                    <View style={[styles.metaChip, { backgroundColor: isDark ? '#1e293b' : '#f1f5f9' }]}>
                      <Calendar size={13} color={colors.textLight} />
                      <Text style={[styles.metaChipText, { color: colors.text }]}>
                        {dt.date} - ساعت {dt.time}
                      </Text>
                    </View>
                  </View>

                  {/* Earnings Row */}
                  <View style={[styles.earningsRow, { borderTopColor: colors.border }]}>
                    <Text style={[styles.earningsValue, { color: '#16a34a' }]}>
                      {earnings.toLocaleString('fa-IR')} <Text style={styles.earningsUnit}>تومان</Text>
                    </Text>
                    <Text style={[styles.earningsLabel, { color: colors.textLight }]}>
                      درآمد خالص دبیر (واریز به کیف پول):
                    </Text>
                  </View>

                  {/* Action Buttons depending on Tab */}
                  {activeTab === 'pending' && (
                    <>
                      <PendingCountdown expiresAt={item.waitingExpiresAt} colors={colors} />
                      <View style={styles.actionsRow}>
                      <TouchableOpacity
                        style={[styles.rejectBtn, isProcessing && { opacity: 0.6 }]}
                        onPress={() => openRejectModal(item._id)}
                        disabled={isProcessing}
                        activeOpacity={0.8}
                      >
                        <XCircle size={16} color="#ef4444" style={{ marginLeft: 6 }} />
                        <Text style={styles.rejectBtnText}>رد درخواست</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.acceptBtn, { backgroundColor: '#16a34a' }, isProcessing && { opacity: 0.6 }]}
                        onPress={() => handleAcceptRequest(item._id)}
                        disabled={isProcessing}
                        activeOpacity={0.85}
                      >
                        {isProcessing ? (
                          <ActivityIndicator size="small" color="#ffffff" />
                        ) : (
                          <>
                            <CheckCircle2 size={16} color="#ffffff" style={{ marginLeft: 6 }} />
                            <Text style={styles.acceptBtnText}>تایید و ایجاد جلسه</Text>
                          </>
                        )}
                      </TouchableOpacity>
                    </View>
                    </>
                  )}

                  {activeTab === 'upcoming' && (
                    <View style={styles.upcomingActionsCol}>
                      {canJoin && (
                        <>
                          <TouchableOpacity
                            style={[styles.joinClassBtn, { backgroundColor: colors.primary }]}
                            onPress={() => handleJoinClass(item)}
                            activeOpacity={0.85}
                          >
                            <Video size={18} color={colors.card} style={{ marginStart: 8 }} />
                            <Text style={styles.joinClassBtnText}>ورود به کلاس آنلاین</Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            style={[
                              styles.chatWithStudentBtn,
                              { backgroundColor: colors.infoBackground, borderColor: colors.border },
                            ]}
                            onPress={() => handleOpenStudentChat(item)}
                            activeOpacity={0.85}
                          >
                            <MessageSquare size={16} color={colors.info} style={{ marginStart: 8 }} />
                            <Text style={[styles.chatWithStudentBtnText, { color: colors.info }]}>
                              ارتباط با دانش‌آموز
                            </Text>
                          </TouchableOpacity>

                          <View
                            style={[
                              styles.webLinkStrip,
                              {
                                backgroundColor: colors.infoBackground,
                                borderColor: colors.border,
                              },
                            ]}
                          >
                            <View style={styles.webLinkStripHeader}>
                              <Laptop size={15} color={colors.info} />
                              <Text style={[styles.webLinkStripTitle, { color: colors.info }]}>
                                لینک ورود در مرورگر (لپ‌تاپ / وب)
                              </Text>
                            </View>
                            <Text style={[styles.webLinkStripHint, { color: colors.textLight }]}>
                              فقط آخرین دستگاه متصل در کلاس باقی می‌ماند و دستگاه قبلی به‌طور خودکار قطع می‌شود.
                            </Text>
                            <View style={styles.webLinkActionsRow}>
                              <TouchableOpacity
                                style={[
                                  styles.webLinkCopyBtn,
                                  { backgroundColor: colors.primary },
                                  webLinkLoadingId === item._id && { opacity: 0.6 },
                                ]}
                                onPress={() => handleCopyWebLink(item)}
                                disabled={webLinkLoadingId === item._id}
                                activeOpacity={0.85}
                              >
                                {webLinkLoadingId === item._id ? (
                                  <ActivityIndicator size="small" color={colors.textOnPrimary} />
                                ) : copiedBookingId === item._id ? (
                                  <Check size={14} color={colors.textOnPrimary} />
                                ) : (
                                  <Copy size={14} color={colors.textOnPrimary} />
                                )}
                                <Text style={[styles.webLinkBtnText, { color: colors.textOnPrimary }]}>
                                  {copiedBookingId === item._id ? 'کپی شد ✓' : 'کپی لینک وب'}
                                </Text>
                              </TouchableOpacity>

                              <TouchableOpacity
                                style={[
                                  styles.webLinkShareBtn,
                                  { backgroundColor: colors.surface, borderColor: colors.border },
                                  webLinkLoadingId === item._id && { opacity: 0.6 },
                                ]}
                                onPress={() => handleShareWebLink(item)}
                                disabled={webLinkLoadingId === item._id}
                                activeOpacity={0.85}
                              >
                                <Share2 size={14} color={colors.info} />
                                <Text style={[styles.webLinkBtnText, { color: colors.info }]}>
                                  اشتراک‌گذاری
                                </Text>
                              </TouchableOpacity>
                            </View>
                          </View>
                        </>
                      )}

                      {!isTeacherInvite && (
                        <TouchableOpacity
                          style={[styles.completeClassBtn, { borderColor: colors.success }, isProcessing && { opacity: 0.6 }]}
                          onPress={() => handleCompleteClass(item._id, item.title || item.topic)}
                          disabled={isProcessing}
                          activeOpacity={0.8}
                        >
                          {isProcessing ? (
                            <ActivityIndicator size="small" color={colors.success} />
                          ) : (
                            <>
                              <CheckCircle2 size={16} color={colors.success} style={{ marginStart: 6 }} />
                              <Text style={[styles.completeClassBtnText, { color: colors.success }]}>
                                پایان کلاس و تسویه حساب
                              </Text>
                            </>
                          )}
                        </TouchableOpacity>
                      )}
                    </View>
                  )}

                  {activeTab === 'history' && item.status === 'completed' && (
                    <TouchableOpacity
                      style={[
                        styles.chatWithStudentBtn,
                        { backgroundColor: colors.infoBackground, borderColor: colors.border, marginTop: 8 },
                      ]}
                      onPress={() => handleOpenStudentChat(item)}
                      activeOpacity={0.85}
                    >
                      <MessageSquare size={16} color={colors.info} style={{ marginStart: 8 }} />
                      <Text style={[styles.chatWithStudentBtnText, { color: colors.info }]}>
                        {item.isChatActive === false
                          ? 'مشاهده تاریخچه گفتگو (بسته شده)'
                          : 'ارتباط با دانش‌آموز (تا ۲۴ ساعت پس از پایان)'}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      {/* Reject Reason Modal */}
      <Modal visible={rejectModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>علت رد درخواست کلاس</Text>
            <Text style={[styles.modalSub, { color: colors.textLight }]}>
              با رد درخواست، وجه پرداختی آزمایشی دانش‌آموز بلافاصله به او بازگردانده می‌شود.
            </Text>

            <TextInput
              style={[
                styles.modalInput,
                { color: colors.text, borderColor: colors.border, backgroundColor: isDark ? '#0f172a' : '#f8fafc' },
              ]}
              placeholder="مثال: در این بازه زمانی امکان تدریس ندارم..."
              placeholderTextColor={colors.textLight}
              value={rejectReason}
              onChangeText={setRejectReason}
              multiline
              numberOfLines={3}
            />

            <View style={styles.modalBtnsRow}>
              <TouchableOpacity
                style={[styles.modalCancelBtn, { borderColor: colors.border }]}
                onPress={() => setRejectModalVisible(false)}
              >
                <Text style={[styles.modalCancelText, { color: colors.text }]}>انصراف</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.modalConfirmRejectBtn,
                  { backgroundColor: colors.error },
                  processingId === rejectingBookingId && { opacity: 0.6 },
                ]}
                disabled={processingId === rejectingBookingId}
                onPress={handleConfirmReject}
              >
                {processingId === rejectingBookingId ? (
                  <ActivityIndicator size="small" color={colors.card} />
                ) : (
                  <Text style={styles.modalConfirmRejectText}>تایید رد درخواست</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
      {/* Teacher Classroom Rules Modal */}
      <Modal visible={rulesModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.rulesModalCard, { backgroundColor: colors.surface }]}>
            <View style={styles.rulesModalHeader}>
              <Text style={[styles.rulesModalTitle, { color: colors.text }]}>قوانین حضور دبیر در کلاس آنلاین</Text>
              <TouchableOpacity onPress={() => setRulesModalVisible(false)} activeOpacity={0.7}>
                <XCircle size={22} color={colors.textLight} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.rulesModalScroll} showsVerticalScrollIndicator={false}>
              {[
                'حضور به موقع در ساعت مقرر الزامی است.',
                'کلاس ۵ دقیقه پیش از شروع باز می‌شود و می‌توانید جهت تست صدا و تصویر زودتر وارد شوید.',
                'مهلت مجاز تاخیر دبیر حداکثر ۳۰ دقیقه است؛ پس از ۳۰ دقیقه، کلاس به صورت خودکار لغو شده، وجه به دانش‌آموز مسترد و ۱ عدم حضور در رزومه شما ثبت می‌گردد.',
                'امکان چت با دانش‌آموز تا ۲۴ ساعت پس از پایان کلاس فعال خواهد بود.',
                'مدت زمان تدریس از زمان ورود شما محاسبه شده و ۵ دقیقه بافر اینترنت به آن افزوده می‌شود.',
              ].map((rule, idx) => (
                <View key={idx} style={[styles.ruleItemRow, { backgroundColor: isDark ? '#1e293b' : '#f8fafc' }]}>
                  <Text style={[styles.ruleItemIndex, { color: colors.primary }]}>{toPersianDigits(idx + 1)}.</Text>
                  <Text style={[styles.ruleItemText, { color: colors.text }]}>{rule}</Text>
                </View>
              ))}
            </ScrollView>

            <TouchableOpacity
              style={[styles.confirmRulesBtn, { backgroundColor: colors.primary }]}
              onPress={() => {
                setRulesAccepted(true);
                setRulesModalVisible(false);
                if (selectedClassForRules) {
                  proceedToLiveClassroom(selectedClassForRules);
                }
              }}
              activeOpacity={0.85}
            >
              <Text style={styles.confirmRulesBtnText}>تایید قوانین و ورود به کلاس</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  backBtn: {
    padding: 6,
    borderRadius: 8,
  },
  headerTitle: {
    fontSize: 16,
    fontFamily: FONT_FAMILY.bold,
  },
  settingsBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabsRow: {
    flexDirection: 'row-reverse',
    borderBottomWidth: 1,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    position: 'relative',
  },
  tabBtnActive: {},
  tabBtnText: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.bold,
  },
  tabBadgeDot: {
    position: 'absolute',
    top: 8,
    right: 12,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#ef4444',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 13,
    fontFamily: FONT_FAMILY.regular,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
  },
  settingsNoticeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  settingsNoticeTextCol: {
    flex: 1,
    alignItems: 'flex-end',
  },
  settingsNoticeTitle: {
    fontSize: 13,
    fontFamily: FONT_FAMILY.bold,
    marginBottom: 2,
  },
  settingsNoticeSub: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.regular,
  },
  emptyCard: {
    padding: 32,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
  },
  emptyTitle: {
    fontSize: 15,
    fontFamily: FONT_FAMILY.bold,
    marginTop: 14,
    marginBottom: 6,
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.regular,
    textAlign: 'center',
    lineHeight: 18,
  },
  bookingCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  bookingCardHeader: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  bookingCode: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.medium,
  },
  statusBadge: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    gap: 4,
  },
  statusBadgeText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.medium,
  },
  studentRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 12,
  },
  avatarWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  avatarPlaceholder: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  studentInfoCol: {
    flex: 1,
    alignItems: 'flex-end',
  },
  studentName: {
    fontSize: 14,
    fontFamily: FONT_FAMILY.bold,
  },
  subjectGrade: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.medium,
    marginTop: 2,
  },
  topicBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
  },
  topicTitle: {
    fontSize: 13,
    fontFamily: FONT_FAMILY.bold,
    textAlign: 'right',
    marginBottom: 4,
  },
  topicDesc: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.regular,
    lineHeight: 18,
    textAlign: 'right',
  },
  metaRow: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 8,
  },
  metaChip: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    gap: 6,
  },
  metaChipText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.medium,
  },
  earningsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
  },
  earningsValue: {
    fontSize: 15,
    fontFamily: FONT_FAMILY.bold,
  },
  earningsUnit: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.regular,
  },
  earningsLabel: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.regular,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  rejectBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#ef4444',
  },
  rejectBtnText: {
    color: '#ef4444',
    fontSize: 13,
    fontFamily: FONT_FAMILY.bold,
  },
  acceptBtn: {
    flex: 1.6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 12,
  },
  acceptBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontFamily: FONT_FAMILY.bold,
  },
  upcomingActionsCol: {
    gap: 8,
    marginTop: 4,
  },
  joinClassBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 14,
  },
  joinClassBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontFamily: FONT_FAMILY.bold,
  },
  webLinkStrip: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  webLinkStripHeader: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
  },
  webLinkStripTitle: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.bold,
  },
  webLinkStripHint: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.regular,
    lineHeight: 17,
    textAlign: 'right',
  },
  webLinkActionsRow: {
    flexDirection: 'row-reverse',
    gap: 8,
    marginTop: 2,
  },
  webLinkCopyBtn: {
    flex: 1.2,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 10,
  },
  webLinkShareBtn: {
    flex: 1,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
  },
  webLinkBtnText: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.bold,
  },
  completeClassBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  completeClassBtnText: {
    fontSize: 13,
    fontFamily: FONT_FAMILY.bold,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    width: '100%',
    borderRadius: 20,
    padding: 20,
  },
  modalTitle: {
    fontSize: 16,
    fontFamily: FONT_FAMILY.bold,
    textAlign: 'right',
    marginBottom: 6,
  },
  modalSub: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.regular,
    lineHeight: 18,
    textAlign: 'right',
    marginBottom: 14,
  },
  modalInput: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    fontSize: 13,
    fontFamily: FONT_FAMILY.regular,
    textAlign: 'right',
    textAlignVertical: 'top',
    height: 80,
    marginBottom: 16,
  },
  modalBtnsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  modalCancelText: {
    fontSize: 13,
    fontFamily: FONT_FAMILY.medium,
  },
  modalConfirmRejectBtn: {
    flex: 1.5,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  modalConfirmRejectText: {
    color: '#ffffff',
    fontSize: 13,
    fontFamily: FONT_FAMILY.bold,
  },
  createVirtualCta: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    borderRadius: 14,
  },
  createVirtualCtaText: {
    color: '#ffffff',
    fontSize: 13,
    fontFamily: FONT_FAMILY.bold,
  },
  errorBanner: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 11.5,
    fontFamily: FONT_FAMILY.medium,
    textAlign: 'right',
  },
  retryBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  retryBtnText: {
    color: '#ffffff',
    fontSize: 11,
    fontFamily: FONT_FAMILY.bold,
  },
  codeSourceWrap: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  sourceChip: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  sourceChipText: {
    fontSize: 10,
    fontFamily: FONT_FAMILY.bold,
  },
  chatWithStudentBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1,
    marginTop: 6,
  },
  chatWithStudentBtnText: {
    fontSize: 13,
    fontFamily: FONT_FAMILY.bold,
  },
  rulesModalCard: {
    width: '100%',
    maxHeight: '80%',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: '#334155',
  },
  rulesModalHeader: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  rulesModalTitle: {
    fontSize: 15,
    fontFamily: FONT_FAMILY.bold,
  },
  rulesModalScroll: {
    maxHeight: 280,
    marginBottom: 16,
  },
  ruleItemRow: {
    flexDirection: 'row-reverse',
    alignItems: 'flex-start',
    marginBottom: 10,
    padding: 10,
    borderRadius: 12,
  },
  ruleItemIndex: {
    fontSize: 13,
    fontFamily: FONT_FAMILY.bold,
    marginStart: 6,
  },
  ruleItemText: {
    flex: 1,
    fontSize: 12.5,
    fontFamily: FONT_FAMILY.medium,
    lineHeight: 20,
    textAlign: 'right',
  },
  confirmRulesBtn: {
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmRulesBtnText: {
    color: '#ffffff',
    fontSize: 13.5,
    fontFamily: FONT_FAMILY.bold,
  },
});

export default OnlineClassesScreen;
