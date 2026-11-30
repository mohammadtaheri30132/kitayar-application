import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  StatusBar,
  Platform,
  NativeModules,
  ScrollView,
  Clipboard,
  Share,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { showError, showSuccess, showConfirm, showWarning } from '../../components/feedback';
import { PersianBottomSheet } from '../../components/common/PersianBottomSheet';
import {
  Mic,
  Video as VideoIcon,
  FileText,
  PhoneOff,
  Users,
  ArrowRight,
  ShieldCheck,
  RefreshCw,
  Copy,
  Share2,
  Laptop,
  Check,
  Clock,
  PlayCircle,
} from 'lucide-react-native';
import { api } from '../../api/axiosConfig';
import { getToken } from '../../utils/storage';
import { useTheme } from '../../context/ThemeContext';
import { FONT_FAMILY } from '../../theme/typography';
import { toPersianNumbers } from '../../utils/date/jalaliHelper';

export default function LiveClassroomScreen({ navigation, route }: any) {
  const { colors, isDark } = useTheme();
  const { sessionId, title = 'کلاس آنلاین', isTestRoom = false } = route?.params || {};

  const [loading, setLoading] = useState(true);
  const [tokenData, setTokenData] = useState<any>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [copiedWebLink, setCopiedWebLink] = useState(false);
  const [rulesAccepted, setRulesAccepted] = useState(false);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [rulesChecked, setRulesChecked] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleSafeBack = useCallback(() => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('MainTabNavigator');
    }
  }, [navigation]);

  const launchNative = useCallback(
    async (url: string, data?: any) => {
      const authToken = await getToken();
      await NativeModules.KitayarClassroom.openClassroom({
        roomUrl: url,
        roomId: data?.roomId || tokenData?.roomId || sessionId || '',
        title: data?.title || tokenData?.title || title || 'کلاس آنلاین',
        isTeacher: true,
        sessionId: sessionId || '',
        token: authToken || '',
        ticketCode: data?.ticketCode || tokenData?.ticketCode || '',
        userName: data?.participant?.name || tokenData?.participant?.name || '',
      });
    },
    [sessionId, title, tokenData]
  );

  const openNativeClassroom = useCallback(
    async (customUrl?: string) => {
      if (!rulesAccepted) {
        setShowRulesModal(true);
        return;
      }

      const roomTarget = tokenData?.roomId || sessionId || 'test-room';
      const url =
        customUrl ||
        tokenData?.directUrl ||
        `https://class.kitayar.ir/classroom/native/${encodeURIComponent(String(roomTarget))}?role=teacher&platform=app`;

      if (!url) {
        showError('نشانی ورود به اتاق کلاس یافت نشد.');
        return;
      }

      if (Platform.OS === 'android' && NativeModules.KitayarClassroom?.openClassroom) {
        try {
          await launchNative(url);
        } catch (err: any) {
          showError(err?.message || 'ورود به اتاق کلاس ممکن نشد.', 'خطا در باز کردن کلاس');
        }
      } else if (tokenData?.webJoinUrl || url) {
        Linking.openURL(tokenData?.webJoinUrl || url).catch(() => {
          showError('امکان باز کردن کلاس در مرورگر فراهم نشد.');
        });
      }
    },
    [launchNative, rulesAccepted, sessionId, tokenData]
  );

  useEffect(() => {
    let isMounted = true;

    const fetchClassToken = async () => {
      if (isTestRoom) {
        const roomTarget = sessionId || 'test-kitayar-live';
        if (isMounted) {
          setTokenData({
            roomId: roomTarget,
            title,
            directUrl: `https://class.kitayar.ir/classroom/native/${encodeURIComponent(String(roomTarget))}?role=teacher&platform=app`,
            webJoinUrl: `https://class.kitayar.ir/classroom/native/${encodeURIComponent(String(roomTarget))}`,
          });
          setShowRulesModal(true);
          setLoading(false);
        }
        return;
      }

      try {
        setLoading(true);
        const res = await api.post(`/classroom/rooms/${sessionId}/token`, {
          clientPlatform: Platform.OS,
          requestedRole: 'teacher',
        });

        if (res.data?.success && res.data?.data) {
          const data = res.data.data;
          if (isMounted) {
            setTokenData(data);
            setShowRulesModal(true);
          }
        } else {
          showError(res.data?.message || 'صدور مجوز ورود به کلاس ناموفق بود.', 'خطا در ورود به کلاس');
          handleSafeBack();
        }
      } catch (err: any) {
        showError(
          err.response?.data?.message || 'امکان برقراری ارتباط با سرور کلاس وجود ندارد.',
          'خطا در اتصال'
        );
        handleSafeBack();
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchClassToken();
    return () => {
      isMounted = false;
    };
  }, [handleSafeBack, isTestRoom, sessionId, title]);

  const handleConfirmRulesAndEnter = () => {
    if (!rulesChecked) {
      showWarning('لطفاً تیک مطالعه و پذیرش ضوابط برگزاری کلاس را فعال کنید.');
      return;
    }
    setRulesAccepted(true);
    setShowRulesModal(false);

    const roomTarget = tokenData?.roomId || sessionId || 'test-room';
    const directUrl =
      tokenData?.directUrl ||
      `https://class.kitayar.ir/classroom/native/${encodeURIComponent(String(roomTarget))}?role=teacher&platform=app`;

    if (Platform.OS === 'android' && NativeModules.KitayarClassroom?.openClassroom && directUrl) {
      launchNative(directUrl, tokenData).catch((err) => {
        console.warn('Native classroom launch warning:', err);
      });
    } else if (tokenData?.webJoinUrl || directUrl) {
      Linking.openURL(tokenData?.webJoinUrl || directUrl).catch(() => {});
    }
  };

  const handleEndClass = async () => {
    try {
      const attRes = await api.get(`/teacher/center/class-requests/${sessionId}/attendance-status`);
      if (attRes.data?.success && attRes.data?.data) {
        const att = attRes.data.data;
        if (!att.canEndClass) {
          showWarning(
            `مدت حضور ثبت‌شده شما تاکنون ${toPersianNumbers(att.teacherAttendanceMinutes)} دقیقه از ${toPersianNumbers(att.bookedDurationMinutes)} دقیقه است.\n\nبرای ثبت پایان جلسه و ارسال به واحد تسویه مالی، حداقل ۵۰٪ زمان کلاس (${toPersianNumbers(att.requiredAttendanceMinutes)} دقیقه) باید سپری شده باشد (${toPersianNumbers(att.minutesNeededToHalf)} دقیقه دیگر).`,
            'نیاز به تکمیل حداقل زمان حضور'
          );
          return;
        }

        showConfirm({
          title: 'ثبت پایان رسمی جلسه و ارسال تسویه',
          message: `مدت حضور شما (${toPersianNumbers(att.teacherAttendanceMinutes)} دقیقه) احراز شده است.\n\nآیا از پایان رسمی این جلسه، بستن اتاق کلاس برای دانش‌آموزان و ارسال پرونده تسویه اطمینان دارید؟`,
          confirmText: 'بله، پایان رسمی جلسه',
          cancelText: 'انصراف',
          isDestructive: true,
          onConfirm: async () => {
            try {
              const compRes = await api.post(
                `/teacher/center/class-requests/${sessionId}/complete`,
                { reason: 'completed' }
              );
              if (compRes.data?.success) {
                showSuccess(
                  'جلسه با موفقیت خاتمه یافت و پرونده تسویه برای بررسی نهایی ثبت شد.',
                  'پایان جلسه ثبت شد'
                );
                handleSafeBack();
              } else {
                showError(compRes.data?.message || 'خطا در ثبت پایان کلاس');
              }
            } catch (err: any) {
              showError(err.response?.data?.message || 'خطا در ثبت پایان کلاس');
            }
          },
        });
      } else {
        showConfirm({
          title: 'پایان جلسه کلاس آنلاین',
          message: 'آیا مایل به بستن اتاق و خاتمه رسمی این جلسه هستید؟',
          confirmText: 'بله، خاتمه جلسه',
          cancelText: 'انصراف',
          isDestructive: true,
          onConfirm: async () => {
            try {
              await api.post(`/classroom/rooms/${sessionId}/end`);
              showSuccess('جلسه کلاس آنلاین با موفقیت خاتمه یافت.');
              handleSafeBack();
            } catch (err: any) {
              showError(err.response?.data?.message || 'خطا در خاتمه جلسه');
            }
          },
        });
      }
    } catch (err: any) {
      showError(err.response?.data?.message || 'خطا در بررسی وضعیت حضور مدرس');
    }
  };

  const webJoinUrl = tokenData?.webJoinUrl as string | undefined;

  const handleCopyWebLink = () => {
    if (!webJoinUrl) return;
    Clipboard.setString(webJoinUrl);
    setCopiedWebLink(true);
    showSuccess('لینک اختصاصی مدرس برای تدریس در مرورگر کپی شد.');
    setTimeout(() => setCopiedWebLink(false), 2500);
  };

  const handleShareWebLink = async () => {
    if (!webJoinUrl) return;
    try {
      await Share.share({
        message: `لینک اختصاصی مدرس (ویژه ورود دبیر در لپ‌تاپ) برای کلاس «${tokenData?.title || title}»:\n${webJoinUrl}`,
      });
    } catch {
      // User dismissed share dialog
    }
  };

  if (loading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
          در حال آماده‌سازی اتاق تدریس و صدور مجوز مدرس...
        </Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* RTL Top Header */}
      <View
        style={[
          styles.header,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <View style={styles.headerStartGroup}>
          <TouchableOpacity
            style={[styles.backBtn, { backgroundColor: colors.surfaceSubtle }]}
            onPress={handleSafeBack}
            activeOpacity={0.75}
          >
            <ArrowRight color={colors.text} size={21} />
          </TouchableOpacity>

          <View style={styles.headerTitles}>
            <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
              {tokenData?.title || title}
            </Text>
            <View style={styles.headerSubrow}>
              <View style={[styles.timerBadge, { backgroundColor: colors.primaryLight }]}>
                <Clock size={12} color={colors.primary} />
                <Text style={[styles.timerText, styles.tabular, { color: colors.primary }]}>
                  {formatTimer(elapsedSeconds)}
                </Text>
              </View>
              <View style={[styles.statusBadge, { backgroundColor: colors.successBackground }]}>
                <ShieldCheck size={12} color={colors.success} />
                <Text style={[styles.statusBadgeText, { color: colors.success }]}>
                  اتاق آماده تدریس
                </Text>
              </View>
            </View>
          </View>
        </View>

        <View
          style={[
            styles.rolePill,
            { backgroundColor: colors.warningBackground, borderColor: colors.warning },
          ]}
        >
          <Users size={13} color={colors.warning} />
          <Text style={[styles.rolePillText, { color: colors.warning }]}>پنل مدرس</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.lobbyContent} showsVerticalScrollIndicator={false}>
        {/* Primary Classroom Entry Card */}
        <View
          style={[
            styles.bannerCard,
            { backgroundColor: colors.surface, borderColor: colors.primary },
          ]}
        >
          <View style={styles.bannerHeader}>
            <View style={[styles.iconCircle, { backgroundColor: colors.primaryLight }]}>
              <VideoIcon size={26} color={colors.primary} />
            </View>
            <View style={styles.bannerTitles}>
              <Text style={[styles.bannerMainTitle, { color: colors.text }]}>
                اتاق کلاس آنلاین کیتایار
              </Text>
              <Text style={[styles.bannerSubTitle, { color: colors.textSecondary }]}>
                تخته هوشمند، ارائه جزوه PDF، گفتگو و مدیریت زنده دانش‌آموزان
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.primaryLaunchBtn, { backgroundColor: colors.primary }]}
            onPress={() => openNativeClassroom()}
            activeOpacity={0.85}
          >
            <PlayCircle size={20} color={colors.textOnPrimary} />
            <Text style={[styles.primaryLaunchBtnText, { color: colors.textOnPrimary }]}>
              ورود به اتاق کلاس آنلاین
            </Text>
          </TouchableOpacity>

          <Text style={[styles.launchHint, { color: colors.textSecondary }]}>
            کلاس به‌صورت تمام‌صفحه باز می‌شود و در صورت بازگشت موقت به این صفحه، هر زمان می‌توانید مجدداً وارد اتاق شوید.
          </Text>
        </View>

        {/* Educator Capabilities Summary */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          امکانات در اختیار شما در اتاق درس:
        </Text>

        <View style={styles.featureGrid}>
          <View
            style={[
              styles.featureItem,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={[styles.featureIconBox, { backgroundColor: colors.primaryLight }]}>
              <FileText size={19} color={colors.primary} />
            </View>
            <Text style={[styles.featureItemTitle, { color: colors.text }]}>
              تخته و نمایش جزوه PDF
            </Text>
            <Text style={[styles.featureItemDesc, { color: colors.textSecondary }]}>
              بارگذاری مستقیم فایل PDF و تصاویر درسی روی تخته هوشمند چندصفحه‌ای
            </Text>
          </View>

          <View
            style={[
              styles.featureItem,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={[styles.featureIconBox, { backgroundColor: colors.accentLight }]}>
              <Mic size={19} color={colors.accent} />
            </View>
            <Text style={[styles.featureItemTitle, { color: colors.text }]}>
              مدیریت نوبت صحبت
            </Text>
            <Text style={[styles.featureItemDesc, { color: colors.textSecondary }]}>
              مشاهده درخواست دست بالا بردن دانش‌آموزان و کنترل میکروفون و دوربین کلاس
            </Text>
          </View>

          <View
            style={[
              styles.featureItem,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={[styles.featureIconBox, { backgroundColor: colors.successBackground }]}>
              <VideoIcon size={19} color={colors.success} />
            </View>
            <Text style={[styles.featureItemTitle, { color: colors.text }]}>
              تصویر زنده و اشتراک صفحه
            </Text>
            <Text style={[styles.featureItemDesc, { color: colors.textSecondary }]}>
              پخش تصویر مدرس با تنظیم هوشمند کیفیت بر اساس سرعت اینترنت شرکت‌کنندگان
            </Text>
          </View>

          <View
            style={[
              styles.featureItem,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={[styles.featureIconBox, { backgroundColor: colors.infoBackground }]}>
              <ShieldCheck size={19} color={colors.info} />
            </View>
            <Text style={[styles.featureItemTitle, { color: colors.text }]}>
              ثبت خودکار حضور و ضبط
            </Text>
            <Text style={[styles.featureItemDesc, { color: colors.textSecondary }]}>
              محاسبه دقیق مدت تدریس مدرس جهت تسویه مالی و ذخیره بازپخش جلسه
            </Text>
          </View>
        </View>

        {/* Reconnect & Laptop Web Link */}
        <View
          style={[
            styles.actionsCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <TouchableOpacity
            style={[styles.refreshBtn, { backgroundColor: colors.surfaceSubtle }]}
            onPress={() => openNativeClassroom()}
            activeOpacity={0.8}
          >
            <RefreshCw size={17} color={colors.text} />
            <Text style={[styles.refreshBtnText, { color: colors.text }]}>
              بازگشت مجدد به محیط کلاس
            </Text>
          </TouchableOpacity>

          {webJoinUrl ? (
            <View
              style={[
                styles.webLinkCard,
                { backgroundColor: colors.infoBackground, borderColor: colors.border },
              ]}
            >
              <View style={styles.webLinkHeader}>
                <Laptop size={17} color={colors.info} />
                <Text style={[styles.webLinkTitle, { color: colors.info }]}>
                  تدریس از طریق لپ‌تاپ یا مرورگر وب (ویژه مدرس)
                </Text>
              </View>
              <Text style={[styles.webLinkDesc, { color: colors.textSecondary }]}>
                این لینک مخصوص نقش مدرس است؛ آن را در اختیار دانش‌آموزان قرار ندهید (دانش‌آموزان لینک مجزای خود را در اپلیکیشن نوکیتا دارند).
              </Text>
              <View style={styles.webLinkRow}>
                <TouchableOpacity
                  style={[styles.webCopyBtn, { backgroundColor: colors.primary }]}
                  onPress={handleCopyWebLink}
                  activeOpacity={0.85}
                >
                  {copiedWebLink ? (
                    <Check size={15} color={colors.textOnPrimary} />
                  ) : (
                    <Copy size={15} color={colors.textOnPrimary} />
                  )}
                  <Text style={[styles.webBtnText, { color: colors.textOnPrimary }]}>
                    {copiedWebLink ? 'لینک مدرس کپی شد' : 'کپی لینک وب مدرس'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.webShareBtn,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                  onPress={handleShareWebLink}
                  activeOpacity={0.85}
                >
                  <Share2 size={15} color={colors.info} />
                  <Text style={[styles.webShareBtnText, { color: colors.info }]}>
                    ارسال به لپ‌تاپ
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : null}
        </View>

        {/* Official End Class & Settlement Button */}
        <TouchableOpacity
          style={[styles.endCallCardBtn, { backgroundColor: colors.danger }]}
          onPress={handleEndClass}
          activeOpacity={0.85}
        >
          <PhoneOff color={colors.textOnPrimary} size={19} />
          <Text style={[styles.endCallCardBtnText, { color: colors.textOnPrimary }]}>
            ثبت پایان رسمی جلسه و ارسال تسویه
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Teacher Settlement & Rules Bottom Sheet */}
      <PersianBottomSheet
        visible={showRulesModal}
        onClose={() => {
          if (rulesAccepted) setShowRulesModal(false);
          else handleSafeBack();
        }}
        title="ضوابط برگزاری و تسویه مالی کلاس آنلاین"
        subtitle="لطفاً پیش از شروع تدریس این موارد را تایید فرمایید"
      >
        <View style={styles.sheetBody}>
          <View
            style={[
              styles.ruleItem,
              { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.ruleBullet, { color: colors.primary }]}>•</Text>
            <Text style={[styles.ruleText, { color: colors.textSecondary }]}>
              مدت زمان رزروشده این جلسه{' '}
              <Text style={[styles.ruleHighlight, { color: colors.primary }]}>
                {toPersianNumbers(tokenData?.durationMinutes || 60)} دقیقه
              </Text>{' '}
              است.
            </Text>
          </View>

          <View
            style={[
              styles.ruleItem,
              { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.ruleBullet, { color: colors.primary }]}>•</Text>
            <Text style={[styles.ruleText, { color: colors.textSecondary }]}>
              برای تایید جلسه و قرار گرفتن در صف تسویه، حضور مدرس در اتاق کلاس حداقل به میزان ۵۰٪ زمان جلسه (معادل{' '}
              <Text style={[styles.ruleHighlight, { color: colors.primary }]}>
                {toPersianNumbers(Math.ceil((tokenData?.durationMinutes || 60) * 0.5))} دقیقه
              </Text>
              ) الزامی است.
            </Text>
          </View>

          <View
            style={[
              styles.ruleItem,
              { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.ruleBullet, { color: colors.primary }]}>•</Text>
            <Text style={[styles.ruleText, { color: colors.textSecondary }]}>
              در صورت عدم حضور دانش‌آموز، با ماندن حداقل ۵۰٪ زمان جلسه در اتاق کلاس می‌توانید پایان جلسه را ثبت کنید تا حق‌التدریس برای تایید به مدیریت ارسال شود.
            </Text>
          </View>

          <TouchableOpacity
            style={styles.checkboxRow}
            onPress={() => setRulesChecked(!rulesChecked)}
            activeOpacity={0.8}
          >
            <View
              style={[
                styles.checkboxBox,
                { borderColor: rulesChecked ? colors.primary : colors.borderDark },
                rulesChecked && { backgroundColor: colors.primary },
              ]}
            >
              {rulesChecked ? <Check size={14} color={colors.textOnPrimary} /> : null}
            </View>
            <Text style={[styles.checkboxLabel, { color: colors.text }]}>
              ضوابط برگزاری و تسویه مالی کلاس را مطالعه کرده و می‌پذیرم.
            </Text>
          </TouchableOpacity>

          <View style={styles.sheetButtonsRow}>
            <TouchableOpacity
              style={[
                styles.sheetConfirmBtn,
                { backgroundColor: rulesChecked ? colors.success : colors.disabled },
              ]}
              disabled={!rulesChecked}
              onPress={handleConfirmRulesAndEnter}
              activeOpacity={0.85}
            >
              <Text style={[styles.sheetConfirmBtnText, { color: colors.textOnPrimary }]}>
                تایید و ورود به اتاق کلاس
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.sheetCancelBtn,
                { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
              ]}
              onPress={() => {
                setShowRulesModal(false);
                handleSafeBack();
              }}
              activeOpacity={0.8}
            >
              <Text style={[styles.sheetCancelBtnText, { color: colors.textSecondary }]}>
                بازگشت
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </PersianBottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  loadingText: {
    marginTop: 14,
    fontSize: 13.5,
    lineHeight: 23,
    fontFamily: FONT_FAMILY.medium,
    textAlign: 'center',
  },
  header: {
    minHeight: 62,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  headerStartGroup: {
    flex: 1,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 10,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitles: {
    flex: 1,
    alignItems: 'flex-end',
  },
  headerTitle: {
    fontSize: 15,
    lineHeight: 24,
    fontFamily: FONT_FAMILY.bold,
    textAlign: 'right',
  },
  headerSubrow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    marginTop: 3,
    gap: 6,
  },
  timerBadge: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  timerText: {
    fontSize: 11.5,
    lineHeight: 19,
    fontFamily: FONT_FAMILY.bold,
  },
  statusBadge: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    gap: 4,
  },
  statusBadgeText: {
    fontSize: 10.5,
    lineHeight: 18,
    fontFamily: FONT_FAMILY.bold,
  },
  rolePill: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    gap: 4,
    borderWidth: 1,
  },
  rolePillText: {
    fontSize: 11.5,
    lineHeight: 19,
    fontFamily: FONT_FAMILY.bold,
  },
  lobbyContent: {
    padding: 16,
    paddingBottom: 36,
    gap: 14,
  },
  bannerCard: {
    borderRadius: 18,
    padding: 18,
    borderWidth: 1.5,
    gap: 14,
  },
  bannerHeader: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 12,
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerTitles: {
    flex: 1,
    alignItems: 'flex-end',
  },
  bannerMainTitle: {
    fontSize: 16,
    lineHeight: 26,
    fontFamily: FONT_FAMILY.bold,
    textAlign: 'right',
  },
  bannerSubTitle: {
    fontSize: 12,
    lineHeight: 20,
    fontFamily: FONT_FAMILY.regular,
    textAlign: 'right',
    marginTop: 2,
  },
  primaryLaunchBtn: {
    borderRadius: 14,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 8,
  },
  primaryLaunchBtnText: {
    fontSize: 15,
    lineHeight: 24,
    fontFamily: FONT_FAMILY.bold,
  },
  launchHint: {
    fontSize: 11.5,
    lineHeight: 20,
    fontFamily: FONT_FAMILY.regular,
    textAlign: 'center',
  },
  sectionTitle: {
    fontSize: 14,
    lineHeight: 23,
    fontFamily: FONT_FAMILY.bold,
    textAlign: 'right',
    marginTop: 2,
  },
  featureGrid: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  featureItem: {
    width: '48.2%',
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
    alignItems: 'flex-end',
    gap: 6,
  },
  featureIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureItemTitle: {
    fontSize: 12.5,
    lineHeight: 21,
    fontFamily: FONT_FAMILY.bold,
    textAlign: 'right',
  },
  featureItemDesc: {
    fontSize: 11,
    lineHeight: 19,
    fontFamily: FONT_FAMILY.regular,
    textAlign: 'right',
  },
  actionsCard: {
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    gap: 12,
  },
  refreshBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    gap: 8,
    borderRadius: 12,
  },
  refreshBtnText: {
    fontSize: 13,
    lineHeight: 21,
    fontFamily: FONT_FAMILY.bold,
  },
  webLinkCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  webLinkHeader: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
  },
  webLinkTitle: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 21,
    fontFamily: FONT_FAMILY.bold,
    textAlign: 'right',
  },
  webLinkDesc: {
    fontSize: 11.5,
    lineHeight: 20,
    fontFamily: FONT_FAMILY.regular,
    textAlign: 'right',
  },
  webLinkRow: {
    flexDirection: 'row-reverse',
    gap: 8,
    marginTop: 2,
  },
  webCopyBtn: {
    flex: 1.3,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
  },
  webBtnText: {
    fontSize: 12,
    lineHeight: 20,
    fontFamily: FONT_FAMILY.bold,
  },
  webShareBtn: {
    flex: 1,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  webShareBtnText: {
    fontSize: 12,
    lineHeight: 20,
    fontFamily: FONT_FAMILY.bold,
  },
  endCallCardBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 14,
    gap: 8,
    marginTop: 4,
  },
  endCallCardBtnText: {
    fontSize: 14,
    lineHeight: 23,
    fontFamily: FONT_FAMILY.bold,
  },
  sheetBody: {
    gap: 10,
  },
  ruleItem: {
    flexDirection: 'row-reverse',
    alignItems: 'flex-start',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  ruleBullet: {
    fontSize: 16,
    lineHeight: 22,
  },
  ruleText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 22,
    fontFamily: FONT_FAMILY.regular,
    textAlign: 'right',
  },
  ruleHighlight: {
    fontFamily: FONT_FAMILY.bold,
    fontVariant: ['tabular-nums'],
  },
  checkboxRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
    marginTop: 4,
  },
  checkboxBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxLabel: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 21,
    fontFamily: FONT_FAMILY.bold,
    textAlign: 'right',
  },
  sheetButtonsRow: {
    flexDirection: 'row-reverse',
    gap: 10,
    marginTop: 6,
  },
  sheetConfirmBtn: {
    flex: 1.7,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetConfirmBtnText: {
    fontSize: 13.5,
    lineHeight: 22,
    fontFamily: FONT_FAMILY.bold,
  },
  sheetCancelBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetCancelBtnText: {
    fontSize: 13,
    lineHeight: 21,
    fontFamily: FONT_FAMILY.bold,
  },
});
