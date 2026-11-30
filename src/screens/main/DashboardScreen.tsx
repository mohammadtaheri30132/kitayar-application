import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, FlatList, ActivityIndicator, Dimensions, Image, RefreshControl, NativeModules, Modal, Linking } from 'react-native';
import { WebView } from 'react-native-webview';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../context/ThemeContext';
import { resolveHarmonizedNoteColor } from '../../theme/colors';
import { spacing, radius, shadows } from '../../theme/tokens';
import { FONT_FAMILY } from '../../theme/typography';
import { 
  Megaphone, ChevronLeft, MapPin, CheckSquare, Plus, FileText, Calendar as CalendarIcon, Clock, X, BookOpen,
  HelpCircle, Send, User, Video, Pencil, Trash2, GraduationCap, Wallet, Sun, Newspaper, Sparkles, MessageCircle
} from 'lucide-react-native';
import GlobalHeader from '../../components/common/GlobalHeader';
import { ToolHeader } from '../../components/common/ToolHeader';
import { PatternBackground } from '../../components/common/PatternBackground';
import { getTodayJalali, formatJalaliDate, formatJalaliStandard, toPersianNumbers, PERSIAN_MONTHS } from '../../utils/date/jalaliHelper';
import { PlanningService, TeacherEvent, DailyNote, TeacherTask, Announcement, Homework } from '../../api/planningService';
import MiniCalendar from '../../components/planning/MiniCalendar';
import AddTaskModal from '../../components/planning/AddTaskModal';
import AddBottomSheet from '../../components/planning/AddBottomSheet';
import { api } from '../../api/axiosConfig';
import { apiCache, buildCacheKey } from '../../api/apiCache';
import { useNetworkSync } from '../../context/NetworkSyncContext';
import { showSuccess, showError, showConfirm, showWarning } from '../../components/feedback';
import * as jalaali from 'jalaali-js';

const { width } = Dimensions.get('window');

const DashboardScreen = ({ navigation }: any) => {
  const { colors, isDark } = useTheme();
  const { subscribeRetry, runSyncTask } = useNetworkSync();
  
  // Data State
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [tasks, setTasks] = useState<TeacherTask[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [notes, setNotes] = useState<DailyNote[]>([]);
  const [homeworks, setHomeworks] = useState<Homework[]>([]);
  const [liveQuestions, setLiveQuestions] = useState<any[]>([]);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // UI State
  const { jy, jm, jd } = getTodayJalali();
  const [selectedDate, setSelectedDate] = useState({ jy, jm, jd });
  const [selectedTimelineDate, setSelectedTimelineDate] = useState<string>(() => formatJalaliStandard(jy, jm, jd));
  const activeFilters = { classes: true, tasks: true, events: true, notes: true, homeworks: true };
  const weekdayListRef = React.useRef<FlatList>(null);
  
  // Independent Calendar State
  const [selectedTag, setSelectedTag] = useState('همه');
  const [calendarTab, setCalendarTab] = useState('روزانه');
  
  // Modals
  const [isAddVisible, setIsAddVisible] = useState(false);
  const [isAddTaskVisible, setIsAddTaskVisible] = useState(false);
  const [editingTask, setEditingTask] = useState<TeacherTask | null>(null);

  // Teacher Profile & Active Classes
  const [teacherProfileData, setTeacherProfileData] = useState<any>(null);
  const [unreadNotifCount, setUnreadNotifCount] = useState<number>(0);
  const [activeClasses, setActiveClasses] = useState<any[]>([]);
  const [pendingClassCount, setPendingClassCount] = useState<number>(0);
  const [inServiceCourses, setInServiceCourses] = useState<any[]>([]);
  const [teacherProvinceName, setTeacherProvinceName] = useState<string>('');
  const [eduNews, setEduNews] = useState<any[]>([]);
  const [isNewsArchiveVisible, setIsNewsArchiveVisible] = useState(false);
  const [activeNewsWebView, setActiveNewsWebView] = useState<{ title: string; url: string } | null>(null);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  const dateStr = formatJalaliDate(jy, jm, jd, true);
  const persianDateStr = toPersianNumbers(dateStr);
  const standardDateStr = formatJalaliStandard(jy, jm, jd);

  // Helper functions for date math
  const getJalaliDateString = useCallback((offsetDays: number) => {
    const gDate = jalaali.toGregorian(jy, jm, jd);
    const jsDate = new Date(gDate.gy, gDate.gm - 1, gDate.gd);
    jsDate.setDate(jsDate.getDate() + offsetDays);
    const j = jalaali.toJalaali(jsDate.getFullYear(), jsDate.getMonth() + 1, jsDate.getDate());
    return formatJalaliStandard(j.jy, j.jm, j.jd);
  }, [jy, jm, jd]);

  const mapScheduleToClasses = useCallback((scheduleData: any[]) => {
    const mappedClasses: any[] = [];
    for (let d = 0; d < 31; d++) {
      const dStr = getJalaliDateString(d - 15);
      const parts = dStr.split('-');
      const cJ = { jy: parseInt(parts[0], 10), jm: parseInt(parts[1], 10), jd: parseInt(parts[2], 10) };
      const gDate = jalaali.toGregorian(cJ.jy, cJ.jm, cJ.jd);
      const jsD = new Date(gDate.gy, gDate.gm - 1, gDate.gd);
      const dIdx = jsD.getDay();

      const dayClasses = scheduleData.filter((c: any) => c.dayOfWeek === dIdx);
      dayClasses.forEach((c: any) => {
        mappedClasses.push({
          id: `class-${c._id}-${dStr}`,
          title: c.subject || 'کلاس',
          classStr: c.className || '',
          time: `${c.startTime} - ${c.endTime}`,
          startTime: c.startTime,
          school: c.schoolName || '',
          room: c.room || '',
          color: c.color || '#3b82f6',
          date: dStr,
        });
      });
    }
    return mappedClasses;
  }, [getJalaliDateString]);

  const mapCombinedEvents = useCallback((evData?: any[], sysData?: any[]) => {
    let allEvents: any[] = [];
    if (Array.isArray(evData)) {
      allEvents = evData.map((e) => ({
        ...e,
        tagLabel: e.type === 'in_service' ? 'ضمن خدمت' : e.type,
        color: e.type === 'in_service' ? '#1E40AF' : (e.color || '#3b82f6'),
        dateInt: parseInt(e.date.split('-')[2], 10),
      }));
    }
    if (Array.isArray(sysData)) {
      const sysEvs = sysData.map((e: any) => ({
        ...e,
        date: e.startDate,
        dateInt: parseInt(e.startDate.split('-')[2], 10),
        color: '#ef4444',
        tagLabel: 'مناسبت تقویم',
        time: 'تمام روز',
      }));
      allEvents = [...allEvents, ...sysEvs];
    }
    return allEvents;
  }, []);

  const hydrateFromCache = useCallback(async () => {
    try {
      const monthStartStr = formatJalaliStandard(selectedDate.jy, selectedDate.jm, 1);
      const daysInMonth = selectedDate.jm <= 6 ? 31 : (selectedDate.jm === 12 ? 29 : 30);
      const monthEndStr = formatJalaliStandard(selectedDate.jy, selectedDate.jm, daysInMonth);
      const STALE_TTL = Number.MAX_SAFE_INTEGER;

      const [ann, ev, sysEv, sched, tsk, nts, hw, inSrv, prof, extCfg] = await Promise.all([
        apiCache.get(buildCacheKey('/teacher/announcements/active', { date: standardDateStr }), STALE_TTL),
        apiCache.get(buildCacheKey('/teacher/events', { startDate: monthStartStr, endDate: monthEndStr }), STALE_TTL),
        apiCache.get(buildCacheKey('/teacher/system-events', { startDate: monthStartStr, endDate: monthEndStr }), STALE_TTL),
        apiCache.get(buildCacheKey('/teacher/schedule'), STALE_TTL),
        apiCache.get(buildCacheKey('/teacher/tasks'), STALE_TTL),
        apiCache.get(buildCacheKey('/teacher/notes'), STALE_TTL),
        apiCache.get(buildCacheKey('/teacher/homeworks'), STALE_TTL),
        apiCache.get(buildCacheKey('/teacher/in-service/courses?limit=10'), STALE_TTL),
        apiCache.get(buildCacheKey('/teacher/profile'), STALE_TTL),
        apiCache.get(buildCacheKey('/extension/config'), STALE_TTL),
      ]);

      let hasAnyCache = false;
      if (ann?.data?.success && ann.data.data) {
        setAnnouncements(ann.data.data);
        hasAnyCache = true;
      }
      const cachedEv = ev?.data?.success ? ev.data.data : undefined;
      const cachedSys = sysEv?.data?.success ? sysEv.data.data : undefined;
      if (cachedEv || cachedSys) {
        setEvents(mapCombinedEvents(cachedEv, cachedSys));
        hasAnyCache = true;
      }
      if (sched?.data?.success && Array.isArray(sched.data.data) && sched.data.data.length > 0) {
        setClasses(mapScheduleToClasses(sched.data.data));
        hasAnyCache = true;
      }
      if (tsk?.data?.success && tsk.data.data) {
        setTasks(tsk.data.data);
        hasAnyCache = true;
      }
      if (nts?.data?.success && nts.data.data) {
        setNotes(nts.data.data);
        hasAnyCache = true;
      }
      if (hw?.data?.success && hw.data.data) {
        setHomeworks(hw.data.data);
        hasAnyCache = true;
      }
      if (inSrv?.data?.success) {
        setInServiceCourses(inSrv.data.data || []);
        setTeacherProvinceName(inSrv.data.teacherSettings?.teacherProvince || '');
        hasAnyCache = true;
      }
      if (prof?.data?.success) {
        setTeacherProfileData(prof.data.data);
        hasAnyCache = true;
      }
      if (extCfg?.data?.success && Array.isArray(extCfg.data.data?.news)) {
        const filteredNews = extCfg.data.data.news.filter(
          (n: any) =>
            !Array.isArray(n.tags) ||
            n.tags.includes('اخبار') ||
            n.tags.includes('خبر')
        );
        setEduNews(filteredNews);
        hasAnyCache = true;
      }

      if (hasAnyCache) {
        setIsLoading(false);
      }
    } catch {}
  }, [selectedDate.jy, selectedDate.jm, standardDateStr, mapCombinedEvents, mapScheduleToClasses]);

  const todayDateStr = getJalaliDateString(0);
  const tomorrowDateStr = getJalaliDateString(1);

  const fetchData = useCallback(async (forceRefresh = false) => {
    try {
      if (forceRefresh) {
        await apiCache.invalidateTags([
          'announcements',
          'events',
          'system-events',
          'schedule',
          'tasks',
          'notes',
          'homeworks',
          'in-service',
          'profile',
          'extension-news',
        ]);
      }

      const monthStartStr = formatJalaliStandard(selectedDate.jy, selectedDate.jm, 1);
      const daysInMonth = selectedDate.jm <= 6 ? 31 : (selectedDate.jm === 12 ? 29 : 30);
      const monthEndStr = formatJalaliStandard(selectedDate.jy, selectedDate.jm, daysInMonth);

      // اجرای موازی تمام درخواست‌ها با بهره‌گیری از کش هوشمند برای لود فوری
      const [
        annResult,
        eventsResult,
        sysEventsResult,
        scheduleResult,
        tasksResult,
        notesResult,
        hwResult,
        liveQResult,
        classReqsResult,
        inSrvResult,
        profResult,
        notifResult,
        extCfgResult,
      ] = await Promise.allSettled([
        PlanningService.getAnnouncements(standardDateStr),
        PlanningService.getEvents(monthStartStr, monthEndStr),
        PlanningService.getSystemEvents(monthStartStr, monthEndStr),
        PlanningService.getSchedule(),
        PlanningService.getTasks(),
        PlanningService.getNotes(),
        PlanningService.getHomeworks(),
        api.get('/teacher/center/requests?tab=pending&limit=5'),
        api.get('/teacher/center/class-requests'),
        api.get('/teacher/in-service/courses?limit=10'),
        api.get('/teacher/profile'),
        api.get('/teacher/notifications'),
        api.get('/extension/config'),
      ]);

      if (annResult.status === 'fulfilled' && annResult.value?.success && annResult.value.data) {
        setAnnouncements(annResult.value.data);
      }

      const evData =
        eventsResult.status === 'fulfilled' && eventsResult.value?.success
          ? eventsResult.value.data
          : undefined;
      const sysData =
        sysEventsResult.status === 'fulfilled' && sysEventsResult.value?.success
          ? sysEventsResult.value.data
          : undefined;
      if (evData || sysData) {
        setEvents(mapCombinedEvents(evData, sysData));
      }

      if (scheduleResult.status === 'fulfilled' && scheduleResult.value?.success && scheduleResult.value.data) {
        const scheduleData = scheduleResult.value.data;

        if (Array.isArray(scheduleData) && scheduleData.length === 0) {
          navigation.navigate('MandatoryScheduleWizardScreen');
          setIsLoading(false);
          return;
        }

        setClasses(mapScheduleToClasses(scheduleData));
      }

      if (tasksResult.status === 'fulfilled' && tasksResult.value?.success && tasksResult.value.data) {
        setTasks(tasksResult.value.data);
      }
      if (notesResult.status === 'fulfilled' && notesResult.value?.success && notesResult.value.data) {
        setNotes(notesResult.value.data);
      }
      if (hwResult.status === 'fulfilled' && hwResult.value?.success && hwResult.value.data) {
        setHomeworks(hwResult.value.data);
      }
      if (liveQResult.status === 'fulfilled' && liveQResult.value.data?.success && Array.isArray(liveQResult.value.data.data)) {
        setLiveQuestions(liveQResult.value.data.data);
      }
      if (classReqsResult.status === 'fulfilled' && classReqsResult.value.data?.success && Array.isArray(classReqsResult.value.data.data)) {
        const list = classReqsResult.value.data.data;
        const nowMs = Date.now();
        setActiveClasses(
          list.filter(
            (c: any) =>
              ['confirmed', 'in_progress'].includes(c.status) &&
              c.canJoinLive !== false &&
              (!c.autoCloseAt || new Date(c.autoCloseAt).getTime() > nowMs)
          )
        );
        setPendingClassCount(list.filter((c: any) => c.status === 'paid_pending_teacher').length);
      }
      if (inSrvResult.status === 'fulfilled' && inSrvResult.value.data?.success) {
        setInServiceCourses(inSrvResult.value.data.data || []);
        setTeacherProvinceName(inSrvResult.value.data.teacherSettings?.teacherProvince || '');
      }
      if (profResult.status === 'fulfilled' && profResult.value.data?.success) {
        setTeacherProfileData(profResult.value.data.data);
      }
      if (notifResult.status === 'fulfilled' && notifResult.value.data?.success && Array.isArray(notifResult.value.data.data)) {
        const unread = notifResult.value.data.data.filter((n: any) => !n.isRead).length;
        setUnreadNotifCount(unread);
      }
      if (extCfgResult.status === 'fulfilled' && extCfgResult.value.data?.success && Array.isArray(extCfgResult.value.data.data?.news)) {
        const filteredNews = extCfgResult.value.data.data.news.filter(
          (n: any) =>
            !Array.isArray(n.tags) ||
            n.tags.includes('اخبار') ||
            n.tags.includes('خبر')
        );
        setEduNews(filteredNews);
      }
    } catch (err) {
      console.warn('Error fetching data:', err);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, [selectedDate.jy, selectedDate.jm, standardDateStr, navigation, mapCombinedEvents, mapScheduleToClasses]);

  // در هر بازگشت به صفحه اصلی داده‌های زنده و یادداشت‌ها/کارها از کش به‌روزرسانی می‌شوند
  const refreshLiveStatus = useCallback(async () => {
    try {
      const [classReqsRes, notifRes, liveQRes, notesRes, tasksRes] = await Promise.allSettled([
        api.get('/teacher/center/class-requests'),
        api.get('/teacher/notifications'),
        api.get('/teacher/center/requests?tab=pending&limit=5'),
        PlanningService.getNotes(),
        PlanningService.getTasks(),
      ]);
      if (notesRes.status === 'fulfilled' && notesRes.value?.success && notesRes.value.data) {
        setNotes(notesRes.value.data);
      }
      if (tasksRes.status === 'fulfilled' && tasksRes.value?.success && tasksRes.value.data) {
        setTasks(tasksRes.value.data);
      }
      if (notifRes.status === 'fulfilled' && notifRes.value.data?.success && Array.isArray(notifRes.value.data.data)) {
        const unread = notifRes.value.data.data.filter((n: any) => !n.isRead).length;
        setUnreadNotifCount(unread);
      }
      if (liveQRes.status === 'fulfilled' && liveQRes.value.data?.success && Array.isArray(liveQRes.value.data.data)) {
        setLiveQuestions(liveQRes.value.data.data);
      }
      if (classReqsRes.status === 'fulfilled' && classReqsRes.value.data?.success && Array.isArray(classReqsRes.value.data.data)) {
        const list = classReqsRes.value.data.data;
        const nowMs = Date.now();
        setActiveClasses(
          list.filter(
            (c: any) =>
              ['confirmed', 'in_progress'].includes(c.status) &&
              c.canJoinLive !== false &&
              (!c.autoCloseAt || new Date(c.autoCloseAt).getTime() > nowMs)
          )
        );
        setPendingClassCount(list.filter((c: any) => c.status === 'paid_pending_teacher').length);
      }
    } catch {}
  }, []);

  const isFirstFocusRef = React.useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (isFirstFocusRef.current) {
        isFirstFocusRef.current = false;
        return;
      }
      // هر بار بازگشت به صفحه اصلی، اطلاعات در پس‌زمینه بدون معطلی از سرور بروز می‌شود
      fetchData(true).catch(() => {});
    }, [fetchData])
  );

  useEffect(() => {
    return subscribeRetry(async () => {
      await fetchData(true);
    });
  }, [subscribeRetry, fetchData]);

  const handleEndClassFromDesk = async (cls: any) => {
    try {
      const attRes = await api.get(`/teacher/center/class-requests/${cls._id}/attendance-status`);
      if (attRes.data?.success && attRes.data?.data) {
        const att = attRes.data.data;
        if (!att.canEndClass) {
          showWarning(
            `حضور شما در کلاس تاکنون ${toPersianNumbers(att.teacherAttendanceMinutes)} دقیقه (از کل ${toPersianNumbers(att.bookedDurationMinutes)} دقیقه) بوده است.\n\nطبق قوانین کیتایار، برای پایان کلاس و ارسال درخواست تسویه مالی، حضور شما باید حداقل ۵۰٪ زمان کل (${toPersianNumbers(att.requiredAttendanceMinutes)} دقیقه) باشد.\n\n${toPersianNumbers(att.minutesNeededToHalf)} دقیقه دیگر تا فعال شدن امکان پایان کلاس باقی مانده است.`,
            'عدم احراز حداقل حضور ۵۰٪'
          );
          return;
        }

        showConfirm({
          title: 'پایان کلاس و ثبت تسویه',
          message: `شما ${toPersianNumbers(att.teacherAttendanceMinutes)} دقیقه در کلاس حضور داشته‌اید (بیش از ۵۰٪ زمان کل).\n\nآیا از خاتمه رسمی این جلسه و ارسال پرونده تسویه به مدیریت اطمینان دارید؟`,
          confirmText: 'بله، پایان کلاس و ثبت تسویه',
          cancelText: 'انصراف',
          isDestructive: true,
          onConfirm: async () => {
            try {
              const compRes = await api.post(`/teacher/center/class-requests/${cls._id}/complete`, {
                reason: 'completed',
              });
              if (compRes.data?.success) {
                showSuccess('کلاس با موفقیت پایان یافت و درخواست تسویه جهت واریز به کیف پول به مدیریت ارسال گردید.', 'پایان کلاس');
                refreshLiveStatus();
              } else {
                showError(compRes.data?.message || 'خطا در خاتمه دادن به کلاس');
              }
            } catch (err: any) {
              showError(err.response?.data?.message || 'خطا در ثبت پایان کلاس');
            }
          },
        });
      } else {
        showError('امکان دریافت وضعیت حضور از سرور وجود ندارد');
      }
    } catch (err: any) {
      showError(err.response?.data?.message || 'خطا در بررسی وضعیت حضور در کلاس');
    }
  };

  const handleClaimAndChat = async (q: any) => {
    try {
      setClaimingId(q._id);
      const res = await api.post(`/teacher/center/requests/${q._id}/claim-and-chat`);
      if (res.data?.success) {
        // Immediately remove question from list
        setLiveQuestions(prev => prev.filter(item => item._id !== q._id));
        showSuccess('سوال با موفقیت به شما اختصاص یافت');
        navigation.navigate('TeacherChatScreen', {
          conversationId: res.data.data.conversationId,
          title: res.data.data.studentName || 'دانش‌آموز',
          studentAvatar: res.data.data.studentAvatar,
        });
      }
    } catch (err: any) {
      showError(err.response?.data?.message || 'این سوال قبلاً توسط همکار دیگری انتخاب شده است.');
      try {
        const liveQRes = await api.get('/teacher/center/requests?tab=pending&limit=5');
        if (liveQRes.data?.success && Array.isArray(liveQRes.data.data)) {
          setLiveQuestions(liveQRes.data.data);
        }
      } catch (e) {}
    } finally {
      setClaimingId(null);
    }
  };

  useEffect(() => {
    let mounted = true;
    (async () => {
      await hydrateFromCache();
      if (mounted) {
        runSyncTask(() => fetchData(true)).catch(() => {});
      }
    })();
    return () => {
      mounted = false;
    };
  }, [hydrateFromCache, fetchData, runSyncTask]);

  const toggleTask = async (task: any) => {
    const isDone = task.status === 'completed';
    const newStatus = isDone ? 'pending' : 'completed';
    setTasks(prev => prev.map(t => t._id === task._id ? { ...t, status: newStatus } : t));
    if (newStatus === 'completed' && task._id) {
      NativeModules.LocalNotification?.cancelNotification?.(String(task._id)).catch(() => {});
    }
    try {
      if (task._id) {
        await PlanningService.updateTask(task._id, { status: newStatus });
      }
    } catch(e) {}
  };

  const handleSaveEvent = async (eventData: any) => {
    const formattedDate = formatJalaliStandard(selectedDate.jy, selectedDate.jm, selectedDate.jd);
    await PlanningService.createEvent({ ...eventData, date: formattedDate });
    fetchData(true);
  };

  const handleSaveTask = async (taskData: any) => {
    if (editingTask?._id) {
      const res = await PlanningService.updateTask(editingTask._id, taskData);
      if (res?.success && res.data) {
        setTasks(prev => prev.map(t => (t._id === editingTask._id ? res.data : t)));
      }
      setEditingTask(null);
      fetchData(true);
      return res?.data;
    }
    const res = await PlanningService.createTask(taskData);
    if (res?.success && res.data) {
      setTasks(prev => [res.data, ...prev]);
    }
    fetchData(true);
    return res?.data;
  };

  const handleDeleteTask = (task: TeacherTask) => {
    if (!task._id) return;
    showConfirm({
      title: 'حذف کار',
      message: `آیا از حذف «${task.title}» مطمئن هستید؟`,
      confirmText: 'حذف',
      cancelText: 'انصراف',
      type: 'danger',
      onConfirm: async () => {
        const taskId = task._id!;
        setTasks(prev => prev.filter(t => t._id !== taskId));
        NativeModules.LocalNotification?.cancelNotification?.(String(taskId)).catch(() => {});
        try {
          await PlanningService.deleteTask(taskId);
          fetchData(true);
        } catch {
          fetchData(true);
        }
      },
    });
  };

  const handleDismissAnnouncement = async (id: string | number) => {
    setAnnouncements(prev => prev.filter(a => a._id !== id));
    try {
      if (typeof id === 'string') await PlanningService.dismissAnnouncement(id);
    } catch (e) {}
  };

  const weekDays = React.useMemo(() => {
    const dayNames = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنج‌شنبه', 'جمعه'];
    const gToday = jalaali.toGregorian(jy, jm, jd);
    const jsToday = new Date(gToday.gy, gToday.gm - 1, gToday.gd);
    const persianTodayIdx = (jsToday.getDay() + 1) % 7;

    return dayNames.map((dayName, idx) => {
      const dStr = getJalaliDateString(idx - persianTodayIdx);
      const dayNum = parseInt(dStr.split('-')[2], 10);
      return {
        dateStr: dStr,
        dayName,
        dayNum: toPersianNumbers(dayNum),
        isToday: dStr === todayDateStr,
      };
    });
  }, [jy, jm, jd, getJalaliDateString, todayDateStr]);

  const timelineDates = [selectedTimelineDate];

  useEffect(() => {
    const idx = weekDays.findIndex((d) => d.dateStr === selectedTimelineDate);
    if (idx < 0) return;
    const timer = setTimeout(() => {
      weekdayListRef.current?.scrollToIndex({
        index: idx,
        animated: true,
        viewPosition: 0.5,
      });
    }, 60);
    return () => clearTimeout(timer);
  }, [selectedTimelineDate, weekDays]);

  const getDateLabel = (dStr: string) => {
    const parts = dStr.split('-');
    if (parts.length === 3) {
      const mName = PERSIAN_MONTHS[parseInt(parts[1]) - 1];
      const dNum = parseInt(parts[2]);
      const formatted = toPersianNumbers(`${dNum} ${mName}`);
      if (dStr === todayDateStr) return `امروز ${formatted}`;
      if (dStr === tomorrowDateStr) return `فردا ${formatted}`;
      return formatted;
    }
    if (dStr === todayDateStr) return 'امروز';
    if (dStr === tomorrowDateStr) return 'فردا';
    return toPersianNumbers(dStr);
  };

  // Calendar combined events (for MiniCalendar dots)
  const calendarEvents = [
    ...events.map(e => ({ ...e, tagLabel: e.type || 'رویداد', isEvent: true })),
    ...tasks.filter(t => t.dueDate).map(t => ({ id: t._id, dateInt: parseInt(t.dueDate!.split('-')[2]), color: '#10b981', tagLabel: t.category || 'کار', title: t.title, isTask: true })),
    ...classes.map(c => ({ id: c.id, dateInt: parseInt(c.date.split('-')[2]), color: '#3b82f6', tagLabel: 'کلاس', title: c.title })),
    ...notes.map(n => ({ id: n._id, dateInt: parseInt(n.date.split('-')[2]), color: n.color || '#fef08a', tagLabel: 'یادداشت', title: n.title || 'یادداشت' })),
    ...homeworks.map(h => {
      const jalaliClean = (h.dueDateJalali || '').replace(/\//g, '-');
      const parts = jalaliClean.split('-');
      const dateInt = parts.length === 3 ? parseInt(parts[2]) : 0;
      const cls = typeof h.classId === 'object' && h.classId ? (h.classId as any) : null;
      return {
        id: `hw-${h._id}`,
        dateInt,
        date: jalaliClean,
        color: '#f97316',
        tagLabel: 'تکلیف',
        title: `تکلیف: ${h.title} (${h.subject})`,
        school: cls ? [cls.schoolName, cls.name ? `کلاس ${cls.name}` : ''].filter(Boolean).join(' - ') : '',
        isHomework: true,
        raw: h
      };
    })
  ];

  const taskTags = Array.from(new Set(calendarEvents.filter(e => e.isTask).map(e => e.tagLabel)));
  const eventTags = Array.from(new Set(calendarEvents.filter(e => e.isEvent).map(e => e.tagLabel)));
  const otherTags = Array.from(new Set(calendarEvents.filter(e => !e.isTask && !e.isEvent).map(e => e.tagLabel)));
  const allTags = ['همه', ...taskTags, ...eventTags, ...otherTags];
  
  const getTagColor = (tag: string) => {
    if (tag === 'همه') return colors.primary;
    const ev = calendarEvents.find(e => e.tagLabel === tag);
    return ev?.color || colors.primary;
  };
  
  const filteredCalendarEvents = calendarEvents.filter((ev) => {
    if (selectedTag !== 'همه' && ev.tagLabel !== selectedTag) return false;
    if (calendarTab === 'روزانه') {
      const evDate = (ev as any).date || (ev as any).dueDate || (ev as any).dateStr; // approximation for tasks/classes
      // if it has dateInt we can use that to match jd
      return ev.dateInt === selectedDate.jd;
    }
    // Simplification for weekly/monthly in this context
    return true; 
  });

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={[]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              runSyncTask(() => fetchData(true)).catch(() => {});
            }}
            colors={[colors.primary]}
          />
        }
      >
        <GlobalHeader
          userFullName={teacherProfileData?.fullName || teacherProfileData?.user?.fullName || 'همکار گرامی'}
          avatarUrl={teacherProfileData?.avatar || teacherProfileData?.user?.avatar}
          showWallet={false}
          minimal={true}
          dateInfo={persianDateStr}
          showHomeActions={true}
          notificationCount={unreadNotifCount}
        />
        
        {/* سه باکس فشرده تمام‌عرض در ابتدای صفحه خانه (برگه امتحانی، آزمون آنلاین، فرم‌ساز) */}
        <View style={styles.compactBannerList}>
          {[
            {
              key: 'physical-exam',
              title: 'برگه امتحانی اختصاصی خودتو بساز!',
              subtitle: 'طراحی و چاپ سوالات تستی و تشریحی استاندارد',
              bg: colors.primary,
              ctaText: 'ساخت',
              route: 'MobileQuestionBuilder',
              image: require('../../assets/image/banner-exam-paper.webp'),
            },
            {
              key: 'online-exam',
              title: 'آزمون آنلاین بساز و برگزار کن!',
              subtitle: 'ارزیابی خودکار دانش‌آموزان با کارنامه فوری',
              bg: colors.success,
              ctaText: 'ساخت',
              route: 'ExamListScreen',
              image: require('../../assets/image/banner-online-exam.webp'),
            },
            {
              key: 'form-builder',
              title: 'فرم‌ساز و نظرسنجی هوشمند',
              subtitle: 'ساخت پرسش‌نامه دلخواه و دریافت گزارش پاسخ‌ها',
              bg: colors.accent,
              ctaText: 'ساخت',
              route: 'FormDashboardScreen',
              image: require('../../assets/image/banner-form-builder.webp'),
            },
          ].map((banner) => (
            <TouchableOpacity
              key={banner.key}
              activeOpacity={0.9}
              onPress={() => navigation.navigate(banner.route)}
              style={[
                styles.compactBannerCard,
                {
                  backgroundColor: banner.bg,
                  shadowColor: banner.bg,
                },
              ]}
            >
              <View
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFill,
                  { backgroundColor: colors.shadow, opacity: isDark ? 0.38 : 0.32 },
                ]}
              />
              <PatternBackground opacity={isDark ? 0.035 : 0.045} />
              <View style={styles.compactBannerRight}>
                <Image
                  source={banner.image}
                  style={styles.compactBannerIconImg}
                  resizeMode="contain"
                />
                <View style={styles.compactBannerTextCol}>
                  <Text
                    style={[styles.compactBannerTitle, { color: colors.textOnPrimary }]}
                    numberOfLines={1}
                  >
                    {banner.title}
                  </Text>
                  <Text
                    style={[styles.compactBannerSubtitle, { color: colors.textOnPrimary }]}
                    numberOfLines={1}
                  >
                    {banner.subtitle}
                  </Text>
                </View>
              </View>

              <View style={[styles.compactBannerCta, { backgroundColor: colors.surface }]}>
                <Text style={[styles.compactBannerCtaText, { color: banner.bg }]}>
                  {banner.ctaText}
                </Text>
                <ChevronLeft color={banner.bg} size={15} strokeWidth={2.4} />
              </View>
            </TouchableOpacity>
          ))}
        </View>

        {/* PENDING ONLINE CLASS REQUESTS ALERT BAR */}
        {pendingClassCount > 0 && (
          <TouchableOpacity
            style={[
              styles.pendingRequestsBanner,
              { backgroundColor: colors.warningBackground, borderColor: colors.warning },
            ]}
            onPress={() => navigation.navigate('OnlineClassesScreen')}
            activeOpacity={0.85}
          >
            <ChevronLeft size={18} color={colors.warning} />
            <Text style={[styles.pendingRequestsBannerText, { color: colors.text }]}>
              {toPersianNumbers(pendingClassCount)} درخواست کلاس آنلاین جدید در انتظار تایید شماست
            </Text>
          </TouchableOpacity>
        )}

        {/* ACTIVE ONLINE CLASSES WIDGETS */}
        {activeClasses.length > 0 &&
          activeClasses.slice(0, 3).map((cls) => (
            <View
              key={cls._id}
              style={[
                styles.activeClassWidget,
                {
                  backgroundColor: colors.successBackground,
                  borderColor: colors.success,
                },
              ]}
            >
              <View style={styles.activeClassWidgetHeader}>
                <View style={[styles.activeClassLiveBadge, { backgroundColor: colors.surface }]}>
                  <View
                    style={[
                      styles.activeClassGreenDot,
                      { backgroundColor: colors.success },
                    ]}
                  />
                  <Text
                    style={[
                      styles.activeClassLiveText,
                      { color: colors.success },
                    ]}
                  >
                    {cls.status === 'in_progress' ? 'در حال برگزاری' : 'کلاس آنلاین تاییدشده'}
                  </Text>
                </View>
                <Text style={[styles.activeClassTitle, { color: colors.text }]} numberOfLines={1}>
                  {cls.title || cls.topic || cls.subjectName || 'جلسه رفع اشکال آنلاین'}
                </Text>
              </View>
              <Text style={[styles.activeClassMeta, { color: colors.textLight }]}>
                {cls.source === 'teacher_invitation'
                  ? `کلاس مجازی معلم (${toPersianNumbers(cls.invitedStudents?.length || 0)} دعوت‌شده)`
                  : `دانش‌آموز: ${cls.studentId?.fullName || 'دانش‌آموز'}`}{' '}
                | ظرفیت: {toPersianNumbers(cls.capacity || 1)} نفر
              </Text>

              <View style={styles.activeClassActionsRow}>
                <TouchableOpacity
                  style={[styles.joinClassBtn, { backgroundColor: colors.success, flex: 1 }]}
                  onPress={() => {
                    navigation.navigate('LiveClassroomScreen', {
                      sessionId: cls._id,
                      bookingCode: cls.bookingCode,
                      title: cls.title || cls.topic,
                    });
                  }}
                >
                  <Video color={colors.card} size={16} />
                  <Text style={styles.joinClassBtnText}>ورود به کلاس آنلاین</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.deskEndClassBtn,
                    { borderColor: colors.border, backgroundColor: colors.surface },
                  ]}
                  onPress={() => handleEndClassFromDesk(cls)}
                >
                  <Text style={[styles.deskEndClassBtnText, { color: colors.text }]}>
                    پایان کلاس و ثبت تسویه
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}

        {/* ADMIN ANNOUNCEMENTS */}
        {announcements.length > 0 && announcements.map(ann => (
          <View key={ann._id} style={[styles.announcementCard, { backgroundColor: isDark ? 'rgba(239,68,68,0.15)' : '#fee2e2', borderColor: isDark ? '#b91c1c' : '#fca5a5' }]}>
            <View style={styles.announcementHeader}>
              <View style={styles.announcementTitleRow}>
                <Megaphone color="#dc2626" size={20} />
                <Text style={[styles.announcementTitle, { color: isDark ? '#fca5a5' : '#991b1b' }]}>⚠ {ann.title}</Text>
              </View>
              <TouchableOpacity onPress={() => handleDismissAnnouncement(ann._id)}>
                <X color={isDark ? '#fca5a5' : '#991b1b'} size={20} />
              </TouchableOpacity>
            </View>
            <Text style={[styles.announcementBody, { color: isDark ? '#fecaca' : '#7f1d1d' }]}>{ann.shortMessage}</Text>
          </View>
        ))}

        {/* QUICK ACCESS SQUIRCLE GRID */}
        <View style={styles.quickAccessSection}>
          <View style={styles.quickAccessHeader}>
            <Text style={[styles.quickAccessTitle, { color: colors.text }]}>دسترسی سریع</Text>
            <Text style={[styles.quickAccessSubtitle, { color: colors.textLight }]}>
              بخش‌های پرکاربرد سامانه
            </Text>
          </View>
          <View style={styles.quickAccessGrid}>
            {[
              { title: 'برنامه کلاسی', route: 'WeeklyScheduleScreen', color: '#2563eb', Icon: CalendarIcon },
              { title: 'یادداشت‌ها', route: 'DailyNotesScreen', color: '#a855f7', Icon: FileText },
              { title: 'مدیریت کارها', route: 'TasksScreen', color: '#059669', Icon: CheckSquare },
              { title: 'ضمن خدمت', route: 'InServiceCoursesScreen', color: '#f59e0b', Icon: GraduationCap },
              { title: 'پروفایل', route: 'ProfileScreen', color: '#0ea5e9', Icon: User },
              { title: 'کیف پول', route: 'TeacherWalletScreen', color: '#ec4899', Icon: Wallet },
              { title: 'اوقات شرعی', route: 'PrayerTimesScreen', color: '#f43f5e', Icon: Sun },
            ].map((item) => {
              const IconComp = item.Icon;
              return (
                <TouchableOpacity
                  key={item.route}
                  style={styles.quickAccessItem}
                  onPress={() => navigation.navigate(item.route)}
                  activeOpacity={0.8}
                >
                  <View
                    style={[
                      styles.quickAccessSquircle,
                      {
                        backgroundColor: item.color,
                        shadowColor: item.color,
                      },
                    ]}
                  >
                    <IconComp color="#ffffff" size={26} strokeWidth={2} />
                  </View>
                  <Text style={[styles.quickAccessLabel, { color: colors.text }]} numberOfLines={1}>
                    {item.title}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* سکشن «ضمن خدمت‌های استان شما» (لیست افقی ۱۰ دوره آخر استان خود معلم بدون دکمه جداگانه در صفحه اصلی) */}
        <View
          style={[
            styles.inServiceSectionContainer,
            shadows.sm,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <View style={styles.inServiceHeaderRow}>
            <View style={styles.inServiceTitleGroup}>
              <Text style={[styles.inServiceSectionTitle, { color: colors.text }]}>
                ضمن خدمت‌ها
              </Text>
              {teacherProvinceName ? (
                <View style={[styles.provincePillBadge, { backgroundColor: colors.primaryLight }]}>
                  <Text style={[styles.provincePillText, { color: colors.primary }]}>
                    {teacherProvinceName}
                  </Text>
                </View>
              ) : null}
            </View>

            <TouchableOpacity
              style={styles.inServiceMoreBtn}
              onPress={() => navigation.navigate('InServiceCoursesScreen')}
              activeOpacity={0.8}
            >
              <Text style={[styles.inServiceMoreBtnText, { color: colors.primary }]}>
                مشاهده بیشتر
              </Text>
              <ChevronLeft size={14} color={colors.primary} />
            </TouchableOpacity>
          </View>

          {inServiceCourses.length === 0 ? (
            <TouchableOpacity
              style={[
                styles.inServiceEmptyCard,
                {
                  backgroundColor: colors.surfaceVariant,
                  borderColor: colors.borderSubtle,
                },
              ]}
              onPress={() => navigation.navigate('InServiceCoursesScreen')}
              activeOpacity={0.85}
            >
              <Text style={[styles.inServiceEmptyTitle, { color: colors.text }]}>
                {teacherProvinceName
                  ? `هنوز دوره ضمن خدمتی برای استان «${teacherProvinceName}» ثبت نشده است`
                  : 'برای مشاهده و دریافت اطلاعیه دوره‌های ضمن خدمت، استان محل خدمت خود را انتخاب کنید'}
              </Text>
              <Text style={[styles.inServiceEmptySub, { color: colors.primary }]}>
                ورود به بخش ضمن خدمت و تنظیم استان ←
              </Text>
            </TouchableOpacity>
          ) : (
            <FlatList
              horizontal
              inverted
              data={inServiceCourses.slice(0, 10)}
              keyExtractor={(item) => item._id}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.inServiceHorizontalScroll}
              renderItem={({ item: course }) => {
                const hasExamDate = Boolean(course.examDate);
                const isRegActive = course.registrationStatus === 'active';

                const statusLabel = hasExamDate
                  ? 'تاریخ آزمون اعلام شد'
                  : isRegActive
                  ? 'ثبت‌نام فعال'
                  : course.registrationStatus === 'closed'
                  ? 'پایان مهلت ثبت‌نام'
                  : 'در انتظار اعلام تاریخ آزمون';

                const statusBg = hasExamDate
                  ? colors.warningBackground
                  : isRegActive
                  ? colors.successBackground
                  : colors.primaryLight;

                const statusColor = hasExamDate
                  ? colors.warning
                  : isRegActive
                  ? colors.success
                  : colors.primary;

                return (
                  <TouchableOpacity
                    style={[
                      styles.inServiceCourseCard,
                      {
                        backgroundColor: colors.surfaceVariant,
                        borderColor: colors.borderSubtle,
                      },
                    ]}
                    onPress={() =>
                      navigation.navigate('InServiceCoursesScreen', {
                        courseId: course._id,
                      })
                    }
                    activeOpacity={0.85}
                  >
                    <Text
                      style={[styles.inServiceCardTitle, { color: colors.text }]}
                      numberOfLines={2}
                    >
                      {course.title}
                    </Text>

                    <View style={styles.inServiceFooterRow}>
                      <CalendarIcon size={13} color={colors.textLight} />
                      <Text
                        style={[
                          styles.inServiceFooterText,
                          { color: colors.textLight },
                        ]}
                        numberOfLines={1}
                      >
                        {course.examDate
                          ? `آزمون: ${toPersianNumbers(course.examDate)}${
                              course.examSlots?.[0]
                                ? ` | ${toPersianNumbers(course.examSlots[0])}`
                                : ''
                            }`
                          : course.registrationDeadline
                          ? `مهلت ثبت‌نام: ${toPersianNumbers(course.registrationDeadline)}`
                          : 'در انتظار اعلام زمان آزمون'}
                      </Text>
                    </View>

                    <View style={styles.inServiceCardTopRow}>
                      {course.courseCode ? (
                        <Text
                          style={[
                            styles.inServiceCodeBadge,
                            {
                              color: colors.textLight,
                              backgroundColor: colors.surface,
                            },
                          ]}
                        >
                          {toPersianNumbers(course.courseCode)}
                        </Text>
                      ) : <View />}

                      <View
                        style={[
                          styles.inServiceStatusPill,
                          { backgroundColor: statusBg },
                        ]}
                      >
                        <Text
                          style={[
                            styles.inServiceStatusPillText,
                            { color: statusColor },
                          ]}
                        >
                          {statusLabel}
                        </Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              }}
            />
          )}
        </View>

        {/* 5 RECENT PENDING STUDENT QUESTIONS */}
        {liveQuestions.length > 0 && (
          <View style={[styles.liveQuestionsContainer, { backgroundColor: isDark ? '#1e293b' : '#eff6ff', borderColor: isDark ? '#334155' : '#bfdbfe' }]}>
            <View style={styles.liveQuestionsHeader}>
              <View style={styles.livePulsePill}>
                <View style={styles.livePulseDot} />
                <Text style={styles.livePulsePillText}>
                  {toPersianNumbers(liveQuestions.length)} سوال در انتظار پاسخ
                </Text>
              </View>
              <View style={styles.liveTitleRow}>
                <HelpCircle size={18} color="#2563eb" />
                <Text style={[styles.liveQuestionsTitle, { color: colors.text }]}>
                  سوالات در جریان دانش‌آموزان
                </Text>
              </View>
            </View>
            <Text style={[styles.liveQuestionsSub, { color: colors.textLight }]}>
              با قبول هر سوال، وارد گفتگوی اختصاصی رفع اشکال با دانش‌آموز می‌شوید.
            </Text>

            {liveQuestions.map((q) => (
              <View
                key={q._id}
                style={[
                  styles.liveQuestionCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.liveCardTopRow}>
                  <View style={styles.priceBadge}>
                    <Text style={styles.priceBadgeText}>
                      {q.price && q.price > 0 ? `${toPersianNumbers(q.price.toLocaleString())} تومان` : 'رایگان'}
                    </Text>
                  </View>
                  <View style={styles.studentMetaRow}>
                    <Text style={[styles.studentNameText, { color: colors.text }]}>
                      {q.studentId?.fullName || 'دانش‌آموز'}
                    </Text>
                    {q.studentId?.avatar ? (
                      <Image source={{ uri: q.studentId.avatar }} style={styles.studentAvatarMini} />
                    ) : (
                      <View style={styles.studentAvatarFallback}>
                        <User size={13} color="#2563eb" />
                      </View>
                    )}
                  </View>
                </View>

                <Text style={[styles.liveQuestionSubject, { color: colors.primary }]}>
                  {q.title}
                </Text>
                <Text style={[styles.liveQuestionContent, { color: colors.textLight }]} numberOfLines={2}>
                  {q.description}
                </Text>

                <TouchableOpacity
                  style={[styles.acceptQuestionBtn, claimingId === q._id && { opacity: 0.7 }]}
                  onPress={() => handleClaimAndChat(q)}
                  disabled={claimingId === q._id}
                  activeOpacity={0.8}
                >
                  {claimingId === q._id ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <>
                      <Text style={styles.acceptQuestionBtnText}>قبول سوال و ورود به گفتگو</Text>
                      <ChevronLeft size={16} color="#ffffff" />
                    </>
                  )}
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        {/* UNIFIED TIMELINE WIDGET */}
        <View style={[styles.widgetCard, shadows.sm, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.widgetHeader}>
             <Text style={[styles.widgetTitle, { color: colors.text }]}>برنامه‌های من</Text>
             <TouchableOpacity
               style={[styles.headerAddTextBtn, { borderColor: colors.primary }]}
               onPress={() => setIsAddVisible(true)}
               activeOpacity={0.75}
             >
               <Plus color={colors.primary} size={16} />
               <Text style={[styles.headerAddTextLabel, { color: colors.primary }]}>افزودن</Text>
             </TouchableOpacity>
          </View>

          <FlatList
            ref={weekdayListRef}
            horizontal
            inverted
            data={weekDays}
            keyExtractor={(item) => item.dateStr}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.weekdayStripContent}
            onScrollToIndexFailed={(info) => {
              setTimeout(() => {
                weekdayListRef.current?.scrollToOffset({
                  offset: info.averageItemLength * info.index,
                  animated: true,
                });
              }, 80);
            }}
            renderItem={({ item }) => {
              const isActive = selectedTimelineDate === item.dateStr;
              return (
                <TouchableOpacity
                  style={[
                    styles.weekdayChip,
                    {
                      backgroundColor: isActive ? colors.primary : colors.surfaceVariant,
                      borderColor: isActive ? colors.primary : colors.border,
                    },
                    isActive && styles.softShadow,
                  ]}
                  onPress={() => setSelectedTimelineDate(item.dateStr)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.weekdayChipName,
                      {
                        color: isActive ? colors.textOnPrimary : colors.text,
                        fontFamily: isActive ? FONT_FAMILY.bold : FONT_FAMILY.medium,
                      },
                    ]}
                  >
                    {item.isToday ? `${item.dayName} (امروز)` : item.dayName}
                  </Text>
                  <Text
                    style={[
                      styles.weekdayChipDate,
                      { color: isActive ? 'rgba(255,255,255,0.88)' : colors.textLight },
                    ]}
                  >
                    {item.dayNum}
                  </Text>
                </TouchableOpacity>
              );
            }}
          />
        {timelineDates.map(dateStr => {
          const dayClasses = activeFilters.classes ? classes.filter(c => c.date === dateStr).sort((a,b) => a.startTime.localeCompare(b.startTime)) : [];
          const dayTasks = activeFilters.tasks ? tasks.filter(t => t.dueDate === dateStr) : [];
          const dayEvents = activeFilters.events ? events.filter(e => e.date === dateStr) : [];
          const dayNotes = activeFilters.notes ? notes.filter(n => n.date === dateStr) : [];
          const dayHomeworks = activeFilters.homeworks !== false ? homeworks.filter(h => {
            const clean = (h.dueDateJalali || '').replace(/\//g, '-');
            return clean === dateStr;
          }) : [];

          const hasAnyItems = dayClasses.length > 0 || dayTasks.length > 0 || dayEvents.length > 0 || dayNotes.length > 0 || dayHomeworks.length > 0;

          if (!hasAnyItems) return null;

          return (
            <View key={dateStr} style={styles.dateGroup}>
              <Text style={[styles.dateGroupTitle, { color: colors.primary, borderBottomColor: colors.border }]}>{getDateLabel(dateStr)}</Text>

              {/* CLASSES */}
              {dayClasses.length > 0 && (
                <View style={styles.categorySection}>
                  <Text style={[styles.categoryTitle, { color: colors.textLight }]}>برنامه کلاسی</Text>
                  <View style={[styles.timelineCard, { backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : '#f8fafc' }]}>
                    {dayClasses.map((cls, idx) => (
                      <View key={cls.id} style={styles.timelineItem}>
                        <View style={styles.timelineTimeCol}>
                          <Text style={[styles.timelineTime, { color: colors.text }]}>{toPersianNumbers(cls.startTime)}</Text>
                        </View>
                        <View style={styles.timelineTrackCol}>
                          <View style={[styles.timelineDot, { backgroundColor: cls.color }]} />
                          {idx !== dayClasses.length - 1 && <View style={[styles.timelineLine, { backgroundColor: colors.border }]} />}
                        </View>
                        <View style={styles.timelineContentCol}>
                          <Text style={[styles.timelineClassTitle, { color: colors.text }]}>
                            {cls.title}{cls.classStr ? ` - ${cls.classStr}` : ''}
                          </Text>
                          {Boolean(cls.school || cls.room) && (
                            <View style={styles.timelineDetailRow}>
                              <MapPin color={colors.textLight} size={14} />
                              <Text style={[styles.timelineDetailText, { color: colors.textLight }]}>
                                {[cls.school, cls.room ? `کلاس ${toPersianNumbers(cls.room)}` : ''].filter(Boolean).join(' · ')}
                              </Text>
                            </View>
                          )}
                        </View>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              {/* TASKS */}
              {dayTasks.length > 0 && (
                <View style={styles.categorySection}>
                  <Text style={[styles.categoryTitle, { color: colors.textLight }]}>کارهایی که ثبت کرده‌اید</Text>
                  <View style={[styles.tasksCard, { backgroundColor: colors.surface }]}>
                    {dayTasks.map((task) => {
                      const isDone = task.status === 'completed';
                      return (
                      <TouchableOpacity key={task._id} style={styles.taskItem} onPress={() => toggleTask(task)} activeOpacity={0.7}>
                        <View style={[styles.checkbox, isDone && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
                          {isDone && <CheckSquare color="#fff" size={12} />}
                        </View>
                        <View style={{ flex: 1, alignItems: 'flex-end' }}>
                          <Text style={[styles.taskText, { color: isDone ? colors.textLight : colors.text }, isDone && { textDecorationLine: 'line-through' }]}>
                            {task.title}
                          </Text>
                          {task.description && (
                            <Text style={[styles.taskDesc, { color: colors.textLight }]}>{task.description}</Text>
                          )}
                        </View>
                      </TouchableOpacity>
                    )})}
                  </View>
                </View>
              )}

              {/* EVENTS */}
              {dayEvents.length > 0 && (
                <View style={styles.categorySection}>
                  <Text style={[styles.categoryTitle, { color: colors.textLight }]}>رویدادها</Text>
                  <View style={{ paddingHorizontal: 4 }}>
                    {dayEvents.map((ev, idx) => (
                      <View key={ev.id || ev._id || idx} style={{ flexDirection: 'row-reverse', alignItems: 'center', marginBottom: 6 }}>
                        <View style={[styles.eventSimpleDot, { backgroundColor: ev.color || colors.primary, width: 6, height: 6, marginLeft: 6, marginRight: 0 }]} />
                        <Text style={{ fontFamily: 'Estedad-FD-Medium', fontSize: 13, color: colors.text, lineHeight: 22, textAlign: 'right', flex: 1 }}>
                          <Text style={{ color: ev.color || colors.primary, fontFamily: 'Estedad-FD-Bold', }}>({ev.type === 'in_service' ? 'ضمن خدمت' : (ev.type || ev.tagLabel || 'رویداد')})</Text> - {ev.title}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              {/* NOTES */}
              {dayNotes.length > 0 && (
                <View style={styles.categorySection}>
                  <Text style={[styles.categoryTitle, { color: colors.textLight }]}>یادداشت‌ها</Text>
                  <View style={styles.notesContainer}>
                    {dayNotes.map((note) => (
                      <View key={note._id} style={[styles.noteCard, { backgroundColor: resolveHarmonizedNoteColor(note.color, isDark), borderWidth: 0 }]}>
                        <FileText color="#333" size={16} style={{ marginLeft: 8, marginRight: 0, marginTop: 2 }} />
                        <Text style={[styles.noteText, { color: '#1e293b' }]}>{note.title ? `${note.title}: ` : ''}{note.content}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              {/* HOMEWORKS */}
              {dayHomeworks.length > 0 && (
                <View style={styles.categorySection}>
                  <Text style={[styles.categoryTitle, { color: '#ea580c' }]}>تکالیف موعد تحویل</Text>
                  <View style={{ gap: 8 }}>
                    {dayHomeworks.map((hw) => {
                      const cls = typeof hw.classId === 'object' && hw.classId ? (hw.classId as any) : null;
                      const className = cls ? cls.name : '';
                      const schoolName = cls ? cls.schoolName : '';
                      const classIdStr = cls ? cls._id : (hw.classId as string);
                      const doneCount = (hw.studentSubmissions || []).filter(s => s.status === 'DONE').length;
                      const totalCount = (hw.studentSubmissions || []).length;

                      return (
                        <TouchableOpacity
                          key={hw._id}
                          style={[styles.homeworkDashboardCard, { backgroundColor: '#fff7ed', borderColor: '#fed7aa' }]}
                          onPress={() => navigation.navigate('HomeworkDetailsScreen', { homeworkId: hw._id, classId: classIdStr })}
                          activeOpacity={0.8}
                        >
                          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                            <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 6 }}>
                              <View style={[styles.homeworkBadgeDashboard, { flexDirection: 'row-reverse' }]}>
                                <BookOpen size={12} color="#ea580c" />
                                <Text style={styles.homeworkBadgeDashboardText}>تکلیف کلاسی</Text>
                              </View>
                              <Text style={[styles.homeworkDashboardSubject, { color: '#c2410c' }]}>{hw.subject}</Text>
                            </View>
                            <ChevronLeft size={16} color="#9a3412" style={{ transform: [{ scaleX: -1 }] }} />
                          </View>

                          <Text style={[styles.homeworkDashboardTitle, { color: '#431407' }]}>{hw.title}</Text>

                          {(className || schoolName) && (
                            <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 4, marginTop: 4 }}>
                              <MapPin size={12} color="#9a3412" />
                              <Text style={[styles.homeworkDashboardMeta, { color: '#9a3412' }]}>
                                {[schoolName, className ? `کلاس ${className}` : ''].filter(Boolean).join(' · ')}
                              </Text>
                            </View>
                          )}

                          {hw.items && hw.items.length > 0 && (
                            <View style={{ marginTop: 6, gap: 3 }}>
                              {hw.items.slice(0, 2).map((item, idx) => (
                                <View key={item._id || idx} style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 6 }}>
                                  <View style={{ width: 5, height: 5, borderRadius: 2.5, backgroundColor: '#f97316' }} />
                                  <Text style={{ fontFamily: 'Estedad-FD-Medium', fontSize: 12, color: '#7c2d12', textAlign: 'right' }} numberOfLines={1}>
                                    {item.title}
                                  </Text>
                                </View>
                              ))}
                              {hw.items.length > 2 && (
                                <Text style={{ fontFamily: 'Estedad-FD-Bold', fontSize: 11, color: '#ea580c', textAlign: 'right', }}>
                                  +{toPersianNumbers(hw.items.length - 2)} مورد دیگر...
                                </Text>
                              )}
                            </View>
                          )}

                          {totalCount > 0 && (
                            <View style={{ marginTop: 8, flexDirection: 'row-reverse', justifyContent: 'flex-start', alignItems: 'center', gap: 6 }}>
                              <Text style={{ fontFamily: 'Estedad-FD-Medium', fontSize: 11, color: '#9a3412', textAlign: 'right' }}>
                                وضعیت بررسی: {toPersianNumbers(doneCount)} از {toPersianNumbers(totalCount)} دانش‌آموز انجام داده‌اند
                              </Text>
                            </View>
                          )}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}
            </View>
          );
        })}

        {/* EMPTY STATE */}
        {!timelineDates.some(dateStr => 
          (activeFilters.classes && classes.some(c => c.date === dateStr)) ||
          (activeFilters.tasks && tasks.some(t => t.dueDate === dateStr)) ||
          (activeFilters.events && events.some(e => e.date === dateStr)) ||
          (activeFilters.notes && notes.some(n => n.date === dateStr)) ||
          (activeFilters.homeworks !== false && homeworks.some(h => (h.dueDateJalali || '').replace(/\//g, '-') === dateStr))
        ) && (
          <View style={[styles.emptyStateBox, { backgroundColor: isDark ? colors.surface : '#f1f5f9', borderColor: colors.border, marginTop: 16 }]}>
            <Text style={[styles.emptyStateTitle, { color: colors.text }]}>برنامه‌ای برای نمایش وجود ندارد 📅</Text>
            <Text style={[styles.emptyStateSub, { color: colors.textLight }]}>از دکمه + برای افزودن برنامه جدید استفاده کنید.</Text>
          </View>
        )}
        </View>

        {/* باکس گفتگو، تعامل و پرسش‌وپاسخ همکاران (بالای تقویم) */}
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => navigation.navigate('InteractionScreen')}
          style={[
            styles.compactBannerCard,
            {
              backgroundColor: colors.info,
              shadowColor: colors.info,
              marginBottom: spacing.lg,
            },
          ]}
        >
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: colors.shadow, opacity: isDark ? 0.38 : 0.32 },
            ]}
          />
          <PatternBackground opacity={isDark ? 0.035 : 0.045} />
          <View style={styles.compactBannerRight}>
            <View
              style={[
                styles.interactionIconBadge,
                { backgroundColor: colors.surface },
              ]}
            >
              <MessageCircle color={colors.info} size={22} strokeWidth={2.2} />
            </View>
            <View style={styles.compactBannerTextCol}>
              <Text
                style={[styles.compactBannerTitle, { color: colors.textOnPrimary }]}
                numberOfLines={1}
              >
                تالار گفتگو و همفکری با همکاران
              </Text>
              <Text
                style={[styles.compactBannerSubtitle, { color: colors.textOnPrimary }]}
                numberOfLines={2}
              >
                سوالی دارید یا نیاز به مشورت دارید؟ اینجا با سایر معلمان صحبت و تبادل نظر کنید
              </Text>
            </View>
          </View>

          <View style={[styles.compactBannerCta, { backgroundColor: colors.surface }]}>
            <Text style={[styles.compactBannerCtaText, { color: colors.info }]}>
              گفتگو
            </Text>
            <ChevronLeft color={colors.info} size={15} strokeWidth={2.4} />
          </View>
        </TouchableOpacity>

        {/* MINI CALENDAR (Always visible at bottom) */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>تقویم شمای کلی</Text>
        </View>
        <View style={[styles.tasksCard, { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, marginBottom: 80 }]}>
          <MiniCalendar 
            events={calendarEvents}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
          />
          
          {/* Tags Row (RTL inverted FlatList) */}
          <FlatList
            horizontal
            inverted
            style={styles.tagsContainer}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 6 }}
            data={[
              { key: 'همه', label: 'همه', color: colors.primary, dashed: false },
              ...eventTags.map((t) => ({ key: t, label: t, color: getTagColor(t), dashed: false })),
              ...taskTags.map((t) => ({ key: t, label: t, color: getTagColor(t), dashed: true })),
              ...otherTags.map((t) => ({ key: t, label: t, color: getTagColor(t), dashed: false })),
            ]}
            keyExtractor={(item, idx) => `${item.key}_${idx}`}
            renderItem={({ item }) => {
              const isSelected = selectedTag === item.key;
              return (
                <TouchableOpacity
                  style={[
                    styles.tagPill,
                    { borderColor: item.color, borderWidth: 1 },
                    item.dashed && !isSelected && { borderStyle: 'dashed' },
                    isSelected ? { backgroundColor: item.color } : { backgroundColor: 'transparent' },
                  ]}
                  onPress={() => setSelectedTag(item.key)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.tagText, { color: isSelected ? colors.textOnPrimary : item.color }]}>
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            }}
          />

          {/* Event Tabs (Daily/Weekly/Monthly) - Segmented Pill */}
          <View style={[styles.segmentedControlWrap, { backgroundColor: colors.surfaceVariant, marginTop: spacing.sm }]}>
            {['روزانه', 'هفتگی', 'ماهانه'].map(tab => {
              const isActive = calendarTab === tab;
              return (
                <TouchableOpacity
                  key={tab}
                  style={[
                    styles.segmentedTabBtn,
                    isActive && [styles.softShadow, { backgroundColor: colors.primary }],
                  ]}
                  onPress={() => setCalendarTab(tab)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.segmentedTabText,
                      {
                        color: isActive ? colors.textOnPrimary : colors.textLight,
                        fontFamily: isActive ? FONT_FAMILY.bold : FONT_FAMILY.medium,
                      },
                    ]}
                  >
                    {tab}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Events List for independent calendar */}
          <View style={[styles.eventsList, { backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : '#f8fafc' }]}>
            {filteredCalendarEvents.length === 0 ? (
              <Text style={{ fontFamily: 'Estedad-FD-Medium', color: colors.textLight, textAlign: 'center', marginVertical: 12 }}>
                هیچ موردی برای این تاریخ وجود ندارد
              </Text>
            ) : (
              filteredCalendarEvents.map((ev, idx) => (
                <TouchableOpacity 
                  key={ev.id || ev._id || idx} 
                  style={[styles.eventItemSimple, { borderBottomColor: colors.border }]}
                  disabled={!ev.isHomework}
                  onPress={() => {
                    if (ev.isHomework && ev.raw) {
                      const cls = typeof ev.raw.classId === 'object' && ev.raw.classId ? ev.raw.classId : null;
                      navigation.navigate('HomeworkDetailsScreen', { 
                        homeworkId: ev.raw._id, 
                        classId: cls ? cls._id : ev.raw.classId 
                      });
                    }
                  }}
                  activeOpacity={ev.isHomework ? 0.7 : 1}
                >
                  <View style={[styles.eventSimpleDot, { backgroundColor: ev.color || '#f59e0b' }]} />
                  <View style={styles.eventItemInfo}>
                    <Text style={[styles.eventItemTitle, { color: colors.text }]}>{ev.title}</Text>
                    {Boolean(ev.location || ev.school || ev.forWhere) && (
                      <View style={{ flexDirection: 'row-reverse', alignItems: 'center', marginTop: 4 }}>
                        <MapPin color={colors.textLight} size={12} />
                        <Text style={[styles.timelineDetailText, { color: colors.textLight, marginRight: 4 }]}>
                          {ev.location || ev.school || ev.forWhere}
                        </Text>
                      </View>
                    )}
                  </View>
                  {(ev.time || ev.startTime) ? (
                    <View style={[styles.eventItemTimeBox, { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#f1f5f9' }]}>
                      <Clock color={colors.primary} size={14} />
                      <Text style={[styles.eventItemTimeText, { color: colors.primary }]}>
                        {toPersianNumbers(ev.time || ev.startTime)}
                      </Text>
                    </View>
                  ) : ev.isHomework ? (
                    <ChevronLeft size={16} color={colors.textLight} />
                  ) : null}
                </TouchableOpacity>
              ))
            )}
          </View>
        </View>

        {/* MY TASKS HORIZONTAL WIDGET */}
        <View style={styles.latestNotesContainer}>
          <View style={styles.latestNotesHeader}>
            <Text style={[styles.widgetTitle, { color: colors.text }]}>کارهای من</Text>
            <TouchableOpacity onPress={() => navigation.navigate('TasksScreen')}>
              <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 12, color: colors.primary }}>مشاهده همه</Text>
            </TouchableOpacity>
          </View>
          <FlatList
            horizontal
            inverted
            data={[...tasks.slice(0, 6), { _id: '__add_task__', isAddAction: true } as any]}
            keyExtractor={(item, index) => item._id || String(index)}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.latestNotesScroll}
            renderItem={({ item: task }: any) => {
              if (task.isAddAction) {
                return (
                  <TouchableOpacity
                    style={[
                      styles.latestNoteAddCard,
                      { borderColor: colors.primary },
                    ]}
                    onPress={() => {
                      setEditingTask(null);
                      setIsAddTaskVisible(true);
                    }}
                    activeOpacity={0.8}
                  >
                    <Plus color={colors.primary} size={22} />
                    <Text style={[styles.latestNoteAddText, { color: colors.primary }]}>
                      افزودن کار
                    </Text>
                  </TouchableOpacity>
                );
              }
              const isDone = task.status === 'completed';
              const priorityColor =
                task.priority === 'urgent'
                  ? '#ef4444'
                  : task.priority === 'important'
                    ? '#f59e0b'
                    : colors.primary;
              const priorityLabel =
                task.priority === 'urgent'
                  ? 'فوری'
                  : task.priority === 'important'
                    ? 'مهم'
                    : 'عادی';
              return (
                <TouchableOpacity
                  style={[
                    styles.taskCarouselCard,
                    styles.softShadow,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      opacity: isDone ? 0.65 : 1,
                    },
                  ]}
                  onPress={() => {
                    setEditingTask(task);
                    setIsAddTaskVisible(true);
                  }}
                  activeOpacity={0.82}
                >
                  <View style={styles.taskCarouselTopRow}>
                    <View style={[styles.taskPriorityPill, { backgroundColor: `${priorityColor}18` }]}>
                      <View style={[styles.taskPriorityDot, { backgroundColor: priorityColor }]} />
                      <Text style={[styles.taskPriorityText, { color: priorityColor }]}>
                        {task.isRoutine ? 'روتین روزانه' : priorityLabel}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => toggleTask(task)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      style={[
                        styles.taskCheckCircle,
                        {
                          borderColor: isDone ? '#10b981' : colors.border,
                          backgroundColor: isDone ? '#10b981' : 'transparent',
                        },
                      ]}
                    >
                      {isDone && <CheckSquare color="#fff" size={12} />}
                    </TouchableOpacity>
                  </View>

                  <Text
                    style={[
                      styles.latestNoteTitle,
                      { color: colors.text, textDecorationLine: isDone ? 'line-through' : 'none', marginTop: 6 },
                    ]}
                    numberOfLines={1}
                  >
                    {task.title}
                  </Text>

                  {(task.dueDate || task.time) && (
                    <Text style={[styles.taskMetaLine, { color: colors.textLight }]} numberOfLines={1}>
                      {task.dueDate ? toPersianNumbers(task.dueDate) : ''}
                      {task.dueDate && task.time ? ' • ' : ''}
                      {task.time ? toPersianNumbers(task.time) : ''}
                    </Text>
                  )}

                  {(task.forWhere || task.forWhom) && (
                    <Text style={[styles.taskMetaSub, { color: colors.textLight }]} numberOfLines={1}>
                      {[task.forWhere, task.forWhom].filter(Boolean).join(' — ')}
                    </Text>
                  )}

                  <View style={[styles.taskCardActionsRow, { borderTopColor: colors.border }]}>
                    <TouchableOpacity
                      style={styles.taskCardActionBtn}
                      onPress={() => {
                        setEditingTask(task);
                        setIsAddTaskVisible(true);
                      }}
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    >
                      <Pencil color={colors.primary} size={13} />
                      <Text style={[styles.taskCardActionText, { color: colors.primary }]}>ویرایش</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.taskCardActionBtn}
                      onPress={() => handleDeleteTask(task)}
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    >
                      <Trash2 color="#ef4444" size={13} />
                      <Text style={[styles.taskCardActionText, { color: '#ef4444' }]}>حذف</Text>
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>
              );
            }}
          />
        </View>

        {/* LATEST NOTES WIDGET */}
        {notes.length > 0 && (
          <View style={styles.latestNotesContainer}>
            <View style={styles.latestNotesHeader}>
              <Text style={[styles.widgetTitle, { color: colors.text }]}>یادداشت‌های اخیر</Text>
              <TouchableOpacity onPress={() => navigation.navigate('DailyNotesScreen')}>
                <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 12, color: colors.primary }}>مشاهده همه</Text>
              </TouchableOpacity>
            </View>
            <FlatList
              horizontal
              inverted
              data={[...notes.slice(0, 5), { _id: '__add_note__', isAddAction: true } as any]}
              keyExtractor={(item, index) => item._id || String(index)}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.latestNotesScroll}
              renderItem={({ item: note }: any) => {
                if (note.isAddAction) {
                  return (
                    <TouchableOpacity
                      style={[
                        styles.latestNoteAddCard,
                        { borderColor: colors.primary },
                      ]}
                      onPress={() => navigation.navigate('AddNoteScreen')}
                      activeOpacity={0.8}
                    >
                      <Plus color={colors.primary} size={22} />
                      <Text style={[styles.latestNoteAddText, { color: colors.primary }]}>
                        افزودن نوشته
                      </Text>
                    </TouchableOpacity>
                  );
                }
                return (
                  <TouchableOpacity
                    style={[
                      styles.latestNoteCard,
                      { backgroundColor: resolveHarmonizedNoteColor(note.color, isDark) },
                    ]}
                    onPress={() => navigation.navigate('AddNoteScreen', { note })}
                    activeOpacity={0.82}
                  >
                    <Text style={[styles.latestNoteDate, { color: colors.textLight }]}>{toPersianNumbers(note.date)}</Text>
                    {note.title ? (
                      <Text style={[styles.latestNoteTitle, { color: colors.text }]} numberOfLines={1}>
                        {note.title}
                      </Text>
                    ) : null}
                    <Text style={[styles.latestNoteContent, { color: colors.text }]} numberOfLines={2}>
                      {note.content}
                    </Text>
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        )}

        {/* EDUCATION NEWS HORIZONTAL BAZAAR LIST */}
        <View style={styles.latestNotesContainer}>
          <View style={styles.latestNotesHeader}>
            <Text style={[styles.widgetTitle, { color: colors.text }]}>آخرین اخبار آموزش و پرورش</Text>
            <TouchableOpacity onPress={() => setIsNewsArchiveVisible(true)}>
              <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 12, color: colors.primary }}>
                مشاهده همه
              </Text>
            </TouchableOpacity>
          </View>

          {eduNews.length === 0 ? (
            <View
              style={[
                styles.newsEmptyBox,
                styles.softShadow,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Newspaper color={colors.textLight} size={22} />
              <Text style={[styles.newsEmptyText, { color: colors.textLight }]}>
                هنوز خبری منتشر نشده است.
              </Text>
            </View>
          ) : (
            <FlatList
              horizontal
              inverted
              data={eduNews.slice(0, 10)}
              keyExtractor={(item, idx) => item._id || item.slug || String(idx)}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.latestNotesScroll}
              renderItem={({ item }) => {
                const targetUrl =
                  item.externalUrl ||
                  item.link ||
                  (item.slug ? `https://kitayar.ir/blog/${item.slug}` : 'https://kitayar.ir/blog');
                const resolvedImgUrl =
                  item.imageUrl && item.imageUrl.startsWith('https://cdn.isna.ir/')
                    ? `https://api.kitayar.ir/api/extension/news-image?url=${encodeURIComponent(item.imageUrl)}`
                    : item.imageUrl;
                return (
                  <TouchableOpacity
                    style={[
                      styles.newsBazaarCard,
                      styles.softShadow,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                    activeOpacity={0.85}
                    onPress={() => Linking.openURL(targetUrl).catch(() => {})}
                  >
                    {resolvedImgUrl ? (
                      <Image
                        source={{ uri: resolvedImgUrl }}
                        style={[styles.newsBazaarCover, { backgroundColor: colors.surfaceVariant }]}
                        resizeMode="cover"
                      />
                    ) : (
                      <View
                        style={[
                          styles.newsBazaarCoverPlaceholder,
                          { backgroundColor: colors.primaryLight },
                        ]}
                      >
                        <Newspaper color={colors.primary} size={30} />
                      </View>
                    )}

                    <View style={styles.newsBazaarBody}>
                      <View style={styles.newsBazaarMetaRow}>
                        <View
                          style={[
                            styles.newsCategoryPill,
                            { backgroundColor: colors.primaryLight },
                          ]}
                        >
                          <Text style={[styles.newsCategoryText, { color: colors.primary }]} numberOfLines={1}>
                            {item.category || 'اخبار'}
                          </Text>
                        </View>
                        {item.publishedAt ? (
                          <Text style={[styles.newsDateText, { color: colors.textLight }]}>
                            {toPersianNumbers(
                              new Date(item.publishedAt).toLocaleString('fa-IR', {
                                month: '2-digit',
                                day: '2-digit',
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            )}
                          </Text>
                        ) : null}
                      </View>

                      <Text
                        style={[styles.newsBazaarTitle, { color: colors.text }]}
                        numberOfLines={2}
                      >
                        {item.title}
                      </Text>

                      {item.summary ? (
                        <Text
                          style={[styles.newsBazaarSummary, { color: colors.textLight }]}
                          numberOfLines={2}
                        >
                          {item.summary}
                        </Text>
                      ) : null}

                      <Text style={[styles.newsSourceFoot, { color: colors.primary }]}>
                        منبع: {item.source || 'خبرگزاری ایسنا'}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              }}
            />
          )}
        </View>

      </ScrollView>

      {/* NEWS ARCHIVE MODAL (50 LATEST) */}
      <Modal
        visible={isNewsArchiveVisible}
        animationType="slide"
        onRequestClose={() => setIsNewsArchiveVisible(false)}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'bottom']}>
          <ToolHeader
            title="آرشیو ۵۰ خبر اخیر آموزش و پرورش"
            onBack={() => setIsNewsArchiveVisible(false)}
          />
          <FlatList
            data={eduNews.slice(0, 50)}
            keyExtractor={(item, idx) => item._id || item.slug || `arch_${idx}`}
            contentContainerStyle={{ padding: 16, gap: 12 }}
            ListEmptyComponent={
              <Text style={[styles.newsEmptyText, { color: colors.textLight, marginTop: 40 }]}>
                خبری یافت نشد.
              </Text>
            }
            renderItem={({ item }) => {
              const targetUrl =
                item.externalUrl ||
                item.link ||
                (item.slug ? `https://kitayar.ir/blog/${item.slug}` : 'https://kitayar.ir/blog');
              const resolvedImgUrl =
                item.imageUrl && item.imageUrl.startsWith('https://cdn.isna.ir/')
                  ? `https://api.kitayar.ir/api/extension/news-image?url=${encodeURIComponent(item.imageUrl)}`
                  : item.imageUrl;
              return (
                <TouchableOpacity
                  style={[
                    styles.newsArchiveRow,
                    styles.softShadow,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                  activeOpacity={0.85}
                  onPress={() => {
                    setIsNewsArchiveVisible(false);
                    Linking.openURL(targetUrl).catch(() => {});
                  }}
                >
                  {resolvedImgUrl ? (
                    <Image
                      source={{ uri: resolvedImgUrl }}
                      style={[styles.newsArchiveThumb, { backgroundColor: colors.surfaceVariant }]}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={[styles.newsArchiveThumb, { backgroundColor: colors.primaryLight, justifyContent: 'center', alignItems: 'center' }]}>
                      <Newspaper color={colors.primary} size={22} />
                    </View>
                  )}
                  <View style={{ flex: 1, alignItems: 'flex-end' }}>
                    <View style={[styles.newsBazaarMetaRow, { width: '100%', marginBottom: 4 }]}>
                      <View style={[styles.newsCategoryPill, { backgroundColor: colors.primaryLight }]}>
                        <Text style={[styles.newsCategoryText, { color: colors.primary }]} numberOfLines={1}>
                          {item.category || 'اخبار'}
                        </Text>
                      </View>
                      {item.publishedAt ? (
                        <Text style={[styles.newsDateText, { color: colors.textLight }]}>
                          {toPersianNumbers(
                            new Date(item.publishedAt).toLocaleString('fa-IR', {
                              dateStyle: 'short',
                              timeStyle: 'short',
                            })
                          )}
                        </Text>
                      ) : null}
                    </View>
                    <Text style={[styles.newsBazaarTitle, { color: colors.text }]} numberOfLines={2}>
                      {item.title}
                    </Text>
                    {item.summary ? (
                      <Text style={[styles.newsBazaarSummary, { color: colors.textLight }]} numberOfLines={2}>
                        {item.summary}
                      </Text>
                    ) : null}
                    <Text style={[styles.newsSourceFoot, { color: colors.primary }]}>
                      منبع: {item.source || 'خبرگزاری ایسنا'}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            }}
          />
        </SafeAreaView>
      </Modal>

      {/* NEWS WEBVIEW MODAL */}
      <Modal
        visible={Boolean(activeNewsWebView)}
        animationType="slide"
        onRequestClose={() => setActiveNewsWebView(null)}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'bottom']}>
          <ToolHeader
            title={activeNewsWebView?.title || 'خبر'}
            onBack={() => setActiveNewsWebView(null)}
          />
          {activeNewsWebView?.url ? (
            <WebView
              source={{ uri: activeNewsWebView.url }}
              startInLoadingState
              renderLoading={() => (
                <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                  <ActivityIndicator size="large" color={colors.primary} />
                </View>
              )}
              renderError={() => (
                <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 14 }}>
                  <Newspaper color={colors.primary} size={42} />
                  <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 15, color: colors.text, textAlign: 'center' }}>
                    {activeNewsWebView.title}
                  </Text>
                  <Text style={{ fontFamily: FONT_FAMILY.regular, fontSize: 12.5, color: colors.textLight, textAlign: 'center', lineHeight: 20 }}>
                    گواهی امنیتی سایت مقصد در این نسخه اندروید قابل تأیید نبود؛ می‌توانید خبر را مستقیماً در مرورگر گوشی باز کنید.
                  </Text>
                  <TouchableOpacity
                    style={{ backgroundColor: colors.primary, paddingHorizontal: 22, paddingVertical: 12, borderRadius: 12 }}
                    onPress={() => Linking.openURL(activeNewsWebView.url)}
                    activeOpacity={0.85}
                  >
                    <Text style={{ fontFamily: FONT_FAMILY.bold, fontSize: 13.5, color: '#fff' }}>
                      باز کردن خبر در مرورگر
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            />
          ) : null}
        </SafeAreaView>
      </Modal>

      {/* BOTTOM SHEETS & MODALS */}
      <AddBottomSheet 
        visible={isAddVisible}
        onClose={() => setIsAddVisible(false)}
        onAddClass={() => navigation.navigate('WeeklyScheduleBuilderScreen')}
        onAddTask={() => setIsAddTaskVisible(true)}
        onAddNote={() => navigation.navigate('DailyNotesScreen')}
      />

      <AddTaskModal 
        visible={isAddTaskVisible} 
        onClose={() => {
          setIsAddTaskVisible(false);
          setEditingTask(null);
        }} 
        onSave={handleSaveTask}
        initialDate={standardDateStr}
        editingTask={editingTask}
      />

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
  compactBannerList: {
    gap: spacing.md,
    marginBottom: spacing.base,
  },
  compactBannerCard: {
    width: '100%',
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    overflow: 'hidden',
    position: 'relative',
    elevation: 6,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.32,
    shadowRadius: 12,
  },
  compactBannerRight: {
    flex: 1,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: spacing.md,
  },
  compactBannerIconImg: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
  },
  interactionIconBadge: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactBannerTextCol: {
    flex: 1,
    alignItems: 'flex-end',
  },
  compactBannerTitle: {
    fontSize: 13.5,
    fontFamily: FONT_FAMILY.bold,
    textAlign: 'right',
    lineHeight: 20,
  },
  compactBannerSubtitle: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.regular,
    textAlign: 'right',
    lineHeight: 17,
    opacity: 0.9,
  },
  compactBannerCta: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 6,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
  },
  compactBannerCtaText: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.bold,
  },
  latestNotesContainer: {
    marginBottom: spacing.xl,
  },
  latestNotesHeader: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  latestNotesScroll: {
    gap: spacing.md,
    paddingVertical: 2,
  },
  latestNoteCard: {
    width: 205,
    padding: spacing.md,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  taskCarouselCard: {
    width: 215,
    padding: spacing.md,
    borderRadius: radius.base,
    borderWidth: 1,
    justifyContent: 'space-between',
  },
  taskCarouselTopRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  taskPriorityPill: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  taskPriorityDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  taskPriorityText: {
    fontSize: 10.5,
    fontFamily: FONT_FAMILY.bold,
  },
  taskCheckCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskMetaLine: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.regular,
    textAlign: 'right',
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  taskMetaSub: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.regular,
    textAlign: 'right',
    marginTop: 2,
  },
  taskCardActionsRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
  },
  taskCardActionBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  taskCardActionText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.bold,
  },
  weekdayStripContent: {
    gap: spacing.sm,
    paddingVertical: 4,
    marginBottom: spacing.md,
  },
  weekdayChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row-reverse',
    gap: 6,
  },
  weekdayChipName: {
    fontSize: 12.5,
  },
  weekdayChipDate: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.medium,
    fontVariant: ['tabular-nums'],
  },
  headerAddTextBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: radius.full,
  },
  headerAddTextLabel: {
    fontSize: 13,
    fontFamily: FONT_FAMILY.bold,
  },
  quickAccessSection: {
    marginBottom: spacing.lg,
  },
  quickAccessHeader: {
    alignItems: 'flex-end',
    marginBottom: spacing.md,
  },
  quickAccessTitle: {
    fontSize: 16,
    fontFamily: FONT_FAMILY.bold,
    textAlign: 'right',
  },
  quickAccessSubtitle: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.regular,
    marginTop: 2,
    textAlign: 'right',
  },
  quickAccessGrid: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
  },
  quickAccessItem: {
    width: '25%',
    alignItems: 'center',
    marginBottom: spacing.md,
    paddingHorizontal: 4,
  },
  quickAccessSquircle: {
    width: 58,
    height: 58,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
  },
  quickAccessLabel: {
    marginTop: 8,
    fontSize: 11.5,
    fontFamily: FONT_FAMILY.bold,
    textAlign: 'center',
  },
  newsEmptyBox: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  newsEmptyText: {
    fontSize: 12.5,
    fontFamily: FONT_FAMILY.medium,
    textAlign: 'center',
  },
  newsBazaarCard: {
    width: 245,
    borderRadius: radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  newsBazaarCover: {
    width: '100%',
    height: 124,
  },
  newsBazaarCoverPlaceholder: {
    width: '100%',
    height: 124,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newsBazaarBody: {
    padding: spacing.md,
  },
  newsBazaarMetaRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  newsCategoryPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  newsCategoryText: {
    fontSize: 10.5,
    fontFamily: FONT_FAMILY.bold,
  },
  newsDateText: {
    fontSize: 10.5,
    fontFamily: FONT_FAMILY.regular,
    fontVariant: ['tabular-nums'],
  },
  newsBazaarTitle: {
    fontSize: 13.5,
    fontFamily: FONT_FAMILY.bold,
    textAlign: 'right',
    lineHeight: 20,
    marginBottom: 4,
  },
  newsBazaarSummary: {
    fontSize: 11.5,
    fontFamily: FONT_FAMILY.regular,
    textAlign: 'right',
    lineHeight: 18,
  },
  newsSourceFoot: {
    fontSize: 10.5,
    fontFamily: FONT_FAMILY.bold,
    textAlign: 'right',
    marginTop: 8,
  },
  newsArchiveRow: {
    flexDirection: 'row-reverse',
    gap: 12,
    padding: 12,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  newsArchiveThumb: {
    width: 82,
    height: 82,
    borderRadius: radius.md,
  },
  latestNoteAddCard: {
    width: 155,
    padding: spacing.md,
    borderRadius: radius.base,
    borderWidth: 1.5,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  latestNoteAddText: {
    fontSize: 12.5,
    fontFamily: FONT_FAMILY.bold,
  },
  latestNoteDate: {
    fontSize: 10,
    fontFamily: 'Estedad-FD-Regular',
    color: '#475569',
    marginBottom: 4,
    textAlign: 'right',
  },
  latestNoteTitle: {
    fontSize: 13,
    fontFamily: 'Estedad-FD-Bold',
    color: '#0f172a',
    marginBottom: 2,
    textAlign: 'right',
  },
  latestNoteContent: {
    fontSize: 12,
    fontFamily: 'Estedad-FD-Medium',
    color: '#1e293b',
    lineHeight: 18,
    textAlign: 'right',
  },

  widgetCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.base,
    marginBottom: spacing.xl,
  },
  widgetHeader: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  widgetTitle: {
    fontSize: 15.5,
    fontFamily: FONT_FAMILY.bold,
    textAlign: 'right',
  },
  filterBtnCompact: {
    width: 34,
    height: 34,
    borderRadius: radius.full,
    justifyContent: 'center',
    alignItems: 'center',
  },
  segmentedControlWrap: {
    flexDirection: 'row-reverse',
    borderRadius: radius.full,
    padding: 4,
    gap: 4,
    marginBottom: spacing.base,
  },
  segmentedTabBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentedTabBtnActive: {},
  segmentedTabText: {
    fontSize: 12.5,
  },
  content: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 100 },
  
  announcementCard: {
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 24,
  },
  announcementHeader: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  announcementTitleRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
  },
  announcementTitle: {
    fontSize: 15,
    fontFamily: 'Estedad-FD-Bold',
    marginRight: 8,
    textAlign: 'right',
  },
  announcementBody: {
    fontSize: 13,
    fontFamily: 'Estedad-FD-Regular',
    lineHeight: 22,
    textAlign: 'right',
  },

  dateGroup: {
    marginBottom: 24,
  },
  dateGroupTitle: {
    fontSize: 15,
    fontFamily: 'Estedad-FD-Bold',
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    paddingBottom: 4,
    textAlign: 'right',
  },
  categorySection: {
    marginBottom: 12,
  },
  categoryTitle: {
    fontSize: 12,
    fontFamily: 'Estedad-FD-Bold',
    marginBottom: 8,
    marginRight: 8,
    textAlign: 'right',
  },

  timelineCard: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 12,
  },
  timelineItem: {
    flexDirection: 'row-reverse',
  },
  timelineTimeCol: {
    width: 45,
    alignItems: 'center',
    paddingTop: 2,
  },
  timelineTime: {
    fontSize: 12,
    fontFamily: 'Estedad-FD-Bold',
  },
  timelineTrackCol: {
    width: 20,
    alignItems: 'center',
  },
  timelineDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    zIndex: 2,
    marginTop: 4,
  },
  timelineLine: {
    width: 2,
    flex: 1,
    marginVertical: -4,
    zIndex: 1,
  },
  timelineContentCol: {
    flex: 1,
    paddingRight: 8,
    paddingLeft: 0,
    paddingBottom: 16,
  },
  timelineClassTitle: {
    fontSize: 14,
    fontFamily: 'Estedad-FD-Bold',
    marginBottom: 4,
    textAlign: 'right',
  },
  timelineDetailRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  timelineDetailText: {
    fontSize: 11,
    fontFamily: 'Estedad-FD-Medium',
    marginRight: 4,
    textAlign: 'right',
  },

  tasksCard: {
    borderRadius: 12,
    padding: 12,
  },
  taskItem: {
    flexDirection: 'row-reverse',
    alignItems: 'flex-start',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    marginLeft: 10,
    marginRight: 0,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2,
  },
  taskText: {
    fontSize: 14,
    fontFamily: 'Estedad-FD-Bold',
    marginBottom: 2,
    textAlign: 'right',
  },
  taskDesc: {
    fontSize: 11,
    fontFamily: 'Estedad-FD-Regular',
    lineHeight: 18,
    textAlign: 'right',
  },

  eventsList: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 12,
  },
  eventItemSimple: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  eventSimpleDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginLeft: 12,
    marginRight: 0,
  },
  eventItemInfo: {
    flex: 1,
  },
  eventItemTitle: {
    fontFamily: 'Estedad-FD-Bold',
    fontSize: 15,
    textAlign: 'right',
  },
  eventItemTimeBox: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  eventItemTimeText: {
    fontFamily: 'Estedad-FD-Bold',
    fontSize: 12,
    marginRight: 4,
  },
  
  tagsContainer: {
    flexDirection: 'row',
    marginTop: 16,
    marginBottom: 8,
  },
  tagDivider: {
    width: 1,
    height: 16,
    backgroundColor: '#cbd5e1',
    marginHorizontal: 8,
    alignSelf: 'center'
  },
  tagPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginRight: 8,
  },
  tagText: {
    fontFamily: 'Estedad-FD-Medium',
    fontSize: 12,
  },
  eventTabsContainer: {
    flexDirection: 'row-reverse',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    marginBottom: 12,
  },
  eventTab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
  },
  eventTabText: {
    fontFamily: 'Estedad-FD-Bold',
    fontSize: 13,
  },

  notesContainer: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 12,
  },
  noteCard: {
    flexDirection: 'row-reverse',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 8,
  },
  noteText: {
    flex: 1,
    fontSize: 12,
    fontFamily: 'Estedad-FD-Regular',
    lineHeight: 20,
    textAlign: 'right',
  },

  emptyStateBox: {
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    marginBottom: 16,
    borderStyle: 'dashed',
  },
  emptyStateTitle: {
    fontSize: 14,
    fontFamily: 'Estedad-FD-Bold',
    marginBottom: 4,
    textAlign: 'center',
  },
  emptyStateSub: {
    fontSize: 12,
    fontFamily: 'Estedad-FD-Regular',
    textAlign: 'center',
    lineHeight: 20,
  },

  sectionHeader: {
    marginTop: 8,
    marginBottom: 16,
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Estedad-FD-Bold',
    textAlign: 'right',
  },

  fab: {
    position: 'absolute',
    bottom: 85,
    right: 24,
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
  },

  managementContainer: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginTop: 16,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  managementGrid: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'space-between',
  },
  managementCard: {
    width: '48%',
    alignItems: 'center',
    paddingVertical: spacing.base,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    ...shadows.sm,
    marginBottom: spacing.sm,
  },
  managementIconWrapper: {
    width: 52,
    height: 52,
    borderRadius: radius.base,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  managementCardText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 12.5,
    textAlign: 'center',
  },
  homeworkDashboardCard: {
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    marginBottom: 4,
  },
  homeworkBadgeDashboard: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ffedd5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  homeworkBadgeDashboardText: {
    fontFamily: 'Estedad-FD-Bold',
    fontSize: 11,
    color: '#ea580c',
  },
  homeworkDashboardSubject: {
    fontFamily: 'Estedad-FD-Bold',
    fontSize: 12,
    textAlign: 'right',
  },
  homeworkDashboardTitle: {
    fontFamily: 'Estedad-FD-Bold',
    fontSize: 14,
    marginTop: 4,
    textAlign: 'right',
  },
  homeworkDashboardMeta: {
    fontFamily: 'Estedad-FD-Medium',
    fontSize: 11,
    textAlign: 'right',
  },
  // 5 Live Pending Questions Widget
  liveQuestionsContainer: {
    borderRadius: 20,
    borderWidth: 1.5,
    padding: 16,
    marginBottom: 16,
  },
  liveQuestionsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  livePulsePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#dbeafe',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    gap: 4,
  },
  livePulseDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#2563eb',
  },
  livePulsePillText: {
    fontSize: 11,
    fontFamily: 'Estedad-FD-Bold',
    color: '#1e40af',
  },
  liveTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  liveQuestionsTitle: {
    fontSize: 15,
    fontFamily: 'Estedad-FD-Bold',
  },
  liveQuestionsSub: {
    fontSize: 11.5,
    fontFamily: 'Estedad-FD-Medium',
    textAlign: 'right',
    marginBottom: 12,
  },
  liveQuestionCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    marginBottom: 10,
  },
  liveCardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  priceBadge: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  priceBadgeText: {
    fontSize: 11,
    fontFamily: 'Estedad-FD-Bold',
    color: '#15803d',
  },
  studentMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  studentNameText: {
    fontSize: 13,
    fontFamily: 'Estedad-FD-Bold',
  },
  studentAvatarMini: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  studentAvatarFallback: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  liveQuestionSubject: {
    fontSize: 13.5,
    fontFamily: 'Estedad-FD-Bold',
    textAlign: 'right',
    marginBottom: 4,
  },
  liveQuestionContent: {
    fontSize: 11.5,
    fontFamily: 'Estedad-FD-Regular',
    textAlign: 'right',
    lineHeight: 18,
    marginBottom: 10,
  },
  acceptQuestionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563eb',
    paddingVertical: 10,
    borderRadius: 10,
    gap: 6,
  },
  acceptQuestionBtnText: {
    color: '#ffffff',
    fontSize: 12.5,
    fontFamily: 'Estedad-FD-Bold',
  },
  activeClassWidget: {
    marginBottom: 14,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  activeClassGreenDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  pendingRequestsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
    gap: 8,
  },
  pendingRequestsBannerText: {
    flex: 1,
    fontSize: 12.5,
    fontFamily: 'Estedad-FD-Bold',
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  activeClassWidgetHeader: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  activeClassLiveBadge: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#dcfce7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  activeClassLiveText: {
    fontSize: 10.5,
    fontFamily: 'Estedad-FD-Bold',
    color: '#15803d',
  },
  activeClassTitle: {
    fontSize: 13,
    fontFamily: 'Estedad-FD-Bold',
    flex: 1,
    textAlign: 'right',
    marginRight: 8,
  },
  activeClassMeta: {
    fontSize: 11,
    fontFamily: 'Estedad-FD-Regular',
    textAlign: 'right',
    marginBottom: 10,
  },
  joinClassBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#10b981',
    paddingVertical: 9,
    borderRadius: 10,
    gap: 6,
  },
  joinClassBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontFamily: 'Estedad-FD-Bold',
  },
  activeClassActionsRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
  },
  deskEndClassBtn: {
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deskEndClassBtnText: {
    fontSize: 11.5,
    fontFamily: 'Estedad-FD-Bold',
  },
  pendingSettlementInfoBox: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    padding: 10,
    borderRadius: 10,
    gap: 8,
    marginTop: 2,
  },
  pendingSettlementInfoText: {
    flex: 1,
    fontSize: 11.5,
    fontFamily: 'Estedad-FD-Medium',
    lineHeight: 18,
    textAlign: 'right',
  },
  inServiceSectionContainer: {
    borderRadius: radius.lg,
    padding: spacing.base,
    borderWidth: 1,
    marginBottom: spacing.base,
  },
  inServiceHeaderRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  inServiceTitleGroup: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: spacing.sm,
  },
  inServiceSectionTitle: {
    fontSize: 15,
    fontFamily: FONT_FAMILY.bold,
    textAlign: 'right',
  },
  provincePillBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  provincePillText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.bold,
  },
  inServiceMoreBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 3,
  },
  inServiceMoreBtnText: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.bold,
  },
  inServiceHorizontalScroll: {
    gap: spacing.md,
    paddingVertical: 2,
  },
  inServiceCourseCard: {
    width: 245,
    borderRadius: radius.base,
    padding: spacing.md,
    borderWidth: 1,
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  inServiceCardTopRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 2,
  },
  inServiceStatusPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.sm,
  },
  inServiceStatusPillText: {
    fontSize: 10.5,
    fontFamily: FONT_FAMILY.bold,
  },
  inServiceCodeBadge: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.medium,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.sm,
    fontVariant: ['tabular-nums'],
  },
  inServiceCardTitle: {
    fontSize: 13,
    fontFamily: FONT_FAMILY.bold,
    textAlign: 'right',
    lineHeight: 21,
    minHeight: 42,
  },
  inServiceFooterRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 5,
  },
  inServiceFooterText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.regular,
    textAlign: 'right',
    flex: 1,
    fontVariant: ['tabular-nums'],
  },
  inServiceEmptyCard: {
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    alignItems: 'center',
    gap: 6,
  },
  inServiceEmptyTitle: {
    fontSize: 12,
    fontFamily: 'Estedad-FD-Medium',
    textAlign: 'center',
    lineHeight: 19,
  },
  inServiceEmptySub: {
    fontSize: 12,
    fontFamily: 'Estedad-FD-Bold',
  },
});

export default DashboardScreen;
