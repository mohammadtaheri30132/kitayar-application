import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  FlatList,
  NativeModules,
  Switch,
} from 'react-native';
import * as jalaali from 'jalaali-js';
import { DateTimePickerAndroid, DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useTheme } from '../../context/ThemeContext';
import {
  X,
  Calendar as CalendarIcon,
  Clock,
  School,
  BookOpen,
  User,
  Tag,
  Check,
  FileText,
  Bell,
  Repeat,
} from 'lucide-react-native';
import { formatJalaliStandard, getTodayJalali, toPersianNumbers } from '../../utils/date/jalaliHelper';
import { PlanningService } from '../../api/planningService';
import { api } from '../../api/axiosConfig';
import { radius, shadows } from '../../theme/tokens';

const { PersianDatePicker, LocalNotification } = NativeModules;

interface AddTaskModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (taskData: any) => Promise<any>;
  initialDate?: string;
  editingTask?: any | null;
}

const QUICK_CATEGORIES = ['مدرسه', 'کلاسی', 'تصحیح', 'جلسه', 'شخصی'];

export default function AddTaskModal({ visible, onClose, onSave, initialDate, editingTask }: AddTaskModalProps) {
  const { colors } = useTheme();
  const { jy, jm, jd } = getTodayJalali();
  const defaultDate = formatJalaliStandard(jy, jm, jd);

  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState('normal');
  const [dueDate, setDueDate] = useState(initialDate || defaultDate);
  const [time, setTime] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [isRoutine, setIsRoutine] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Cascading School -> Class -> Student states
  const [schools, setSchools] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [loadingOrg, setLoadingOrg] = useState(false);
  const [loadingStudents, setLoadingStudents] = useState(false);

  const [selectedSchool, setSelectedSchool] = useState<any | null>(null);
  const [selectedClass, setSelectedClass] = useState<any | null>(null);
  const [selectedStudent, setSelectedStudent] = useState<any | null>(null);

  useEffect(() => {
    if (!visible) return;
    if (editingTask) {
      setTitle(editingTask.title || '');
      setPriority(editingTask.priority || 'normal');
      setDueDate(editingTask.dueDate || initialDate || defaultDate);
      setTime(editingTask.time || '');
      setCategory(editingTask.category || '');
      setDescription(editingTask.description || '');
      setIsRoutine(Boolean(editingTask.isRoutine));
      setReminderEnabled(
        editingTask.reminderEnabled !== undefined ? Boolean(editingTask.reminderEnabled) : true
      );
    } else {
      resetForm();
      setDueDate(initialDate || defaultDate);
    }
    loadSchoolsAndClasses();
  }, [visible, initialDate, editingTask]);

  const loadSchoolsAndClasses = async () => {
    setLoadingOrg(true);
    try {
      const [schoolRes, classRes] = await Promise.all([
        PlanningService.getSchools().catch(() => ({ success: false, data: [] })),
        PlanningService.getClasses().catch(() => ({ success: false, data: [] })),
      ]);
      if (schoolRes?.success && Array.isArray(schoolRes.data)) {
        setSchools(schoolRes.data);
      }
      if (classRes?.success && Array.isArray(classRes.data)) {
        setClasses(classRes.data);
      }
    } catch (e) {
      console.warn('Error loading schools/classes:', e);
    } finally {
      setLoadingOrg(false);
    }
  };

  const filteredClasses = useMemo(() => {
    if (!selectedSchool) return [];
    const schoolId = selectedSchool._id || selectedSchool.id;
    const schoolName = selectedSchool.name;
    return classes.filter((c: any) => {
      const cSchoolId = c.schoolId?._id || c.schoolId || c.school?._id || c.school;
      const cSchoolName = c.school?.name || c.schoolName;
      return (schoolId && cSchoolId === schoolId) || (schoolName && cSchoolName === schoolName);
    });
  }, [classes, selectedSchool]);

  const handleSelectSchool = (school: any) => {
    const isSame = (selectedSchool?._id || selectedSchool?.id) === (school._id || school.id);
    if (isSame) {
      setSelectedSchool(null);
      setSelectedClass(null);
      setSelectedStudent(null);
      setStudents([]);
      return;
    }
    setSelectedSchool(school);
    setSelectedClass(null);
    setSelectedStudent(null);
    setStudents([]);
  };

  const handleSelectClass = async (cls: any) => {
    const clsId = cls._id || cls.id;
    const isSame = (selectedClass?._id || selectedClass?.id) === clsId;
    if (isSame) {
      setSelectedClass(null);
      setSelectedStudent(null);
      setStudents([]);
      return;
    }
    setSelectedClass(cls);
    setSelectedStudent(null);
    setStudents([]);
    if (!clsId) return;

    setLoadingStudents(true);
    try {
      let res: any;
      try {
        res = await api.get(`/teacher/classrooms/${clsId}/students/list`);
      } catch {
        res = await api.get(`/teacher/classrooms/${clsId}/students`);
      }
      if (res?.data?.success && Array.isArray(res.data.data)) {
        const mapped = res.data.data.map((item: any, idx: number) => {
          const firstName = item.firstName || '';
          const lastName = item.lastName || '';
          const fullName =
            firstName || lastName
              ? `${firstName} ${lastName}`.trim()
              : item.studentId?.user?.fullName || item.name || `دانش‌آموز ${idx + 1}`;
          const phone =
            item.studentPhone ||
            item.phoneNumber ||
            item.phone ||
            item.studentId?.user?.phone ||
            item.studentId?.phone ||
            '';
          return {
            _id: item._id || item.studentId?._id || `${clsId}_st_${idx}`,
            fullName,
            phone,
          };
        });
        setStudents(mapped);
      }
    } catch (e) {
      console.warn('Error loading students:', e);
    } finally {
      setLoadingStudents(false);
    }
  };

  const handleSelectStudent = (student: any) => {
    const isSame = selectedStudent?._id === student._id;
    setSelectedStudent(isSame ? null : student);
  };

  const handleOpenDatePicker = async () => {
    const today = getTodayJalali();
    let y = today.jy;
    let m = today.jm;
    let d = today.jd;

    if (dueDate) {
      const parts = dueDate.replace(/\//g, '-').split('-').map(Number);
      if (parts.length === 3 && !parts.some(isNaN)) {
        [y, m, d] = parts;
      }
    }

    try {
      if (PersianDatePicker && PersianDatePicker.show) {
        const res = await PersianDatePicker.show({
          title: 'انتخاب تاریخ انجام',
          year: y,
          month: m,
          day: d,
        });
        if (res && res.year) {
          setDueDate(formatJalaliStandard(res.year, res.month, res.day));
        }
      } else {
        DateTimePickerAndroid.open({
          value: new Date(),
          mode: 'date',
          onChange: (event: DateTimePickerEvent, selected?: Date) => {
            if (event.type === 'set' && selected) {
              const t = getTodayJalali();
              setDueDate(formatJalaliStandard(t.jy, t.jm, t.jd));
            }
          },
        });
      }
    } catch (e: any) {
      if (e?.code !== 'USER_CANCELLED') {
        console.warn('DatePicker error:', e);
      }
    }
  };

  const handleOpenTimePicker = () => {
    const now = new Date();
    let h = now.getHours();
    let m = now.getMinutes();

    if (time) {
      const parts = time.split(':').map(Number);
      if (parts.length === 2 && !parts.some(isNaN)) {
        [h, m] = parts;
      }
    }

    DateTimePickerAndroid.open({
      value: new Date(2025, 0, 1, h, m),
      mode: 'time',
      is24Hour: true,
      onChange: (event: DateTimePickerEvent, selectedTime?: Date) => {
        if (event.type === 'set' && selectedTime) {
          const hh = String(selectedTime.getHours()).padStart(2, '0');
          const mm = String(selectedTime.getMinutes()).padStart(2, '0');
          setTime(`${hh}:${mm}`);
        }
      },
    });
  };

  const resetForm = () => {
    setTitle('');
    setPriority('normal');
    setDueDate(initialDate || defaultDate);
    setTime('');
    setCategory('');
    setDescription('');
    setReminderEnabled(true);
    setIsRoutine(false);
    setSelectedSchool(null);
    setSelectedClass(null);
    setSelectedStudent(null);
    setStudents([]);
  };

  const scheduleLocalReminder = async (taskId: string, resolvedWhere?: string) => {
    if (!LocalNotification) return;
    if (!reminderEnabled && !isRoutine) {
      LocalNotification.cancelNotification?.(taskId).catch(() => {});
      return;
    }
    if (!LocalNotification.scheduleNotification) return;

    const today = getTodayJalali();
    let jyVal = today.jy;
    let jmVal = today.jm;
    let jdVal = today.jd;
    if (dueDate) {
      const dateParts = dueDate.replace(/\//g, '-').split('-').map(Number);
      if (dateParts.length === 3 && !dateParts.some(isNaN)) {
        [jyVal, jmVal, jdVal] = dateParts;
      }
    }

    let hour = 9;
    let minute = 0;
    if (time) {
      const timeParts = time.split(':').map(Number);
      if (timeParts.length === 2 && !timeParts.some(isNaN)) {
        [hour, minute] = timeParts;
      }
    }

    const gDate = jalaali.toGregorian(jyVal, jmVal, jdVal);
    const triggerDate = new Date(gDate.gy, gDate.gm - 1, gDate.gd, hour, minute, 0, 0);
    const bodyText = resolvedWhere
      ? `${title.trim()} (${resolvedWhere})`
      : description.trim() || 'زمان انجام کار ثبت‌شده فرا رسیده است.';

    try {
      await LocalNotification.scheduleNotification({
        id: taskId,
        title: isRoutine ? `یادآوری کار روزانه: ${title.trim()}` : `یادآوری کار: ${title.trim()}`,
        body: bodyText,
        triggerAtMillis: triggerDate.getTime(),
        isDaily: isRoutine,
        hour,
        minute,
      });
    } catch (err) {
      console.warn('LocalNotification schedule failed:', err);
    }
  };

  const handleSave = async () => {
    if (!title.trim()) return;
    setIsLoading(true);
    try {
      const resolvedWhere = selectedSchool
        ? selectedClass
          ? `${selectedSchool.name} - ${selectedClass.name || selectedClass.title}`
          : selectedSchool.name
        : editingTask?.forWhere || undefined;
      const resolvedWhom = selectedStudent
        ? selectedStudent.fullName
        : editingTask?.forWhom || undefined;

      const saved: any = await onSave({
        title: title.trim(),
        priority,
        dueDate: dueDate || undefined,
        time: time || undefined,
        category: category.trim() || (isRoutine ? 'روتین روزانه' : undefined),
        forWhere: resolvedWhere,
        forWhom: resolvedWhom,
        schoolId: selectedSchool?._id || selectedSchool?.id || undefined,
        classId: selectedClass?._id || selectedClass?.id || undefined,
        description: description.trim() || undefined,
        isRoutine,
        reminderEnabled: reminderEnabled || isRoutine,
      });
      const notifId = saved?._id || saved?.data?._id || `task_${Date.now()}`;
      await scheduleLocalReminder(String(notifId), resolvedWhere);
      resetForm();
      onClose();
    } catch (e) {
      console.warn('Failed to save task', e);
    } finally {
      setIsLoading(false);
    }
  };

  const priorities = [
    { value: 'normal', label: 'عادی', color: '#3b82f6' },
    { value: 'important', label: 'مهم', color: '#f59e0b' },
    { value: 'urgent', label: 'فوری', color: '#ef4444' },
  ];

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />

        <View style={[styles.container, { backgroundColor: colors.background }]}>
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <View style={styles.headerTextWrap}>
              <Text style={[styles.headerTitle, { color: colors.text }]}>
                {editingTask ? 'ویرایش کار' : 'افزودن کار جدید'}
              </Text>
              <Text style={[styles.headerSubtitle, { color: colors.textLight }]}>
                برنامه‌ریزی کارهای روزانه و مدرسه‌ای
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
              activeOpacity={0.7}
            >
              <X color={colors.text} size={20} />
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            {/* Title */}
            <View style={styles.labelRow}>
              <Text style={[styles.label, { color: colors.text }]}>عنوان کار</Text>
              <View style={[styles.requiredBadge, { backgroundColor: `${colors.primary}15` }]}>
                <Text style={[styles.requiredText, { color: colors.primary }]}>الزامی</Text>
              </View>
            </View>
            <TextInput
              style={[
                styles.input,
                { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface },
              ]}
              placeholder="مثال: تصحیح برگه‌های ریاضی"
              placeholderTextColor={colors.textLight}
              value={title}
              onChangeText={setTitle}
            />

            {/* Priority */}
            <Text style={[styles.label, { color: colors.text }]}>اولویت انجام</Text>
            <View style={styles.typesGrid}>
              {priorities.map((p) => {
                const active = priority === p.value;
                return (
                  <TouchableOpacity
                    key={p.value}
                    activeOpacity={0.8}
                    style={[
                      styles.typeChip,
                      { borderColor: colors.border, backgroundColor: colors.surface },
                      active && { backgroundColor: p.color, borderColor: p.color },
                    ]}
                    onPress={() => setPriority(p.value)}
                  >
                    <View
                      style={[
                        styles.priorityDot,
                        { backgroundColor: active ? '#fff' : p.color },
                      ]}
                    />
                    <Text style={[styles.typeText, { color: active ? '#fff' : colors.text }]}>
                      {p.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Date & Time Pickers */}
            <View style={styles.row}>
              <View style={styles.flex1}>
                <Text style={[styles.label, { color: colors.text }]}>تاریخ انجام</Text>
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={handleOpenDatePicker}
                  style={[
                    styles.pickerBtn,
                    { borderColor: colors.primary + '55', backgroundColor: colors.surface },
                  ]}
                >
                  <CalendarIcon color={colors.primary} size={18} />
                  <Text style={[styles.pickerValueText, { color: colors.text }]}>
                    {dueDate ? toPersianNumbers(dueDate) : 'انتخاب تاریخ'}
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={{ width: 12 }} />

              <View style={styles.flex1}>
                <Text style={[styles.label, { color: colors.text }]}>ساعت (اختیاری)</Text>
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={handleOpenTimePicker}
                  style={[
                    styles.pickerBtn,
                    { borderColor: colors.border, backgroundColor: colors.surface },
                  ]}
                >
                  <Clock color={time ? colors.primary : colors.textLight} size={18} />
                  <Text
                    style={[
                      styles.pickerValueText,
                      { color: time ? colors.text : colors.textLight },
                    ]}
                  >
                    {time ? toPersianNumbers(time) : 'انتخاب ساعت'}
                  </Text>
                  {!!time && (
                    <TouchableOpacity
                      onPress={() => setTime('')}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      style={styles.clearIconBtn}
                    >
                      <X color={colors.textLight} size={14} />
                    </TouchableOpacity>
                  )}
                </TouchableOpacity>
              </View>
            </View>

            {/* Cascading School -> Class -> Student Card */}
            <View
              style={[
                styles.sectionCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.sectionHeaderRow}>
                <School color={colors.primary} size={18} />
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  ارتباط با مدرسه، کلاس و دانش‌آموز (اختیاری)
                </Text>
              </View>

              {/* Step 1: Schools */}
              <Text style={[styles.subLabel, { color: colors.textLight }]}>انتخاب مدرسه</Text>
              {loadingOrg ? (
                <ActivityIndicator size="small" color={colors.primary} style={styles.inlineLoader} />
              ) : schools.length === 0 ? (
                <Text style={[styles.emptyHint, { color: colors.textLight }]}>
                  مدرسه‌ای ثبت نشده است.
                </Text>
              ) : (
                <FlatList
                  horizontal
                  inverted
                  showsHorizontalScrollIndicator={false}
                  data={schools}
                  keyExtractor={(item, idx) => item._id || item.id || `sch_${idx}`}
                  contentContainerStyle={styles.chipsScroll}
                  renderItem={({ item }) => {
                    const isSelected =
                      (selectedSchool?._id || selectedSchool?.id) === (item._id || item.id);
                    return (
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => handleSelectSchool(item)}
                        style={[
                          styles.selectChip,
                          {
                            backgroundColor: isSelected ? colors.primary : colors.background,
                            borderColor: isSelected ? colors.primary : colors.border,
                          },
                        ]}
                      >
                        {isSelected && <Check color="#fff" size={14} />}
                        <Text
                          style={[
                            styles.selectChipText,
                            { color: isSelected ? '#fff' : colors.text },
                          ]}
                        >
                          {item.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  }}
                />
              )}

              {/* Step 2: Classes (shown when a school is selected) */}
              {selectedSchool && (
                <View style={[styles.cascadeBlock, { borderTopColor: colors.border }]}>
                  <View style={styles.subLabelRow}>
                    <BookOpen color={colors.primary} size={15} />
                    <Text style={[styles.subLabel, { color: colors.textLight, marginBottom: 0 }]}>
                      کلاس‌های {selectedSchool.name}
                    </Text>
                  </View>
                  {filteredClasses.length === 0 ? (
                    <Text style={[styles.emptyHint, { color: colors.textLight }]}>
                      کلاسی برای این مدرسه ثبت نشده است.
                    </Text>
                  ) : (
                    <FlatList
                      horizontal
                      inverted
                      showsHorizontalScrollIndicator={false}
                      data={filteredClasses}
                      keyExtractor={(item, idx) => item._id || item.id || `cls_${idx}`}
                      contentContainerStyle={styles.chipsScroll}
                      renderItem={({ item }) => {
                        const isSelected =
                          (selectedClass?._id || selectedClass?.id) === (item._id || item.id);
                        return (
                          <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={() => handleSelectClass(item)}
                            style={[
                              styles.selectChip,
                              {
                                backgroundColor: isSelected ? colors.primary : colors.background,
                                borderColor: isSelected ? colors.primary : colors.border,
                              },
                            ]}
                          >
                            {isSelected && <Check color="#fff" size={14} />}
                            <Text
                              style={[
                                styles.selectChipText,
                                { color: isSelected ? '#fff' : colors.text },
                              ]}
                            >
                              {item.name || item.title}
                            </Text>
                          </TouchableOpacity>
                        );
                      }}
                    />
                  )}
                </View>
              )}

              {/* Step 3: Students (shown when a class is selected) */}
              {selectedClass && (
                <View style={[styles.cascadeBlock, { borderTopColor: colors.border }]}>
                  <View style={styles.subLabelRow}>
                    <User color={colors.primary} size={15} />
                    <Text style={[styles.subLabel, { color: colors.textLight, marginBottom: 0 }]}>
                      دانش‌آموزان کلاس {selectedClass.name || selectedClass.title}
                    </Text>
                  </View>
                  {loadingStudents ? (
                    <ActivityIndicator
                      size="small"
                      color={colors.primary}
                      style={styles.inlineLoader}
                    />
                  ) : students.length === 0 ? (
                    <Text style={[styles.emptyHint, { color: colors.textLight }]}>
                      دانش‌آموزی در این کلاس ثبت نشده است.
                    </Text>
                  ) : (
                    <FlatList
                      horizontal
                      inverted
                      showsHorizontalScrollIndicator={false}
                      data={students}
                      keyExtractor={(item) => item._id}
                      contentContainerStyle={styles.chipsScroll}
                      renderItem={({ item }) => {
                        const isSelected = selectedStudent?._id === item._id;
                        return (
                          <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={() => handleSelectStudent(item)}
                            style={[
                              styles.selectChip,
                              {
                                backgroundColor: isSelected ? colors.primary : colors.background,
                                borderColor: isSelected ? colors.primary : colors.border,
                              },
                            ]}
                          >
                            {isSelected && <Check color="#fff" size={14} />}
                            <Text
                              style={[
                                styles.selectChipText,
                                { color: isSelected ? '#fff' : colors.text },
                              ]}
                            >
                              {item.fullName}
                            </Text>
                          </TouchableOpacity>
                        );
                      }}
                    />
                  )}
                </View>
              )}
            </View>

            {/* Category (Optional quick chips + input) */}
            <View style={styles.labelRow}>
              <Tag color={colors.textLight} size={15} />
              <Text style={[styles.label, { color: colors.text, marginTop: 0, marginBottom: 0 }]}>
                دسته‌بندی (اختیاری)
              </Text>
            </View>
            <FlatList
              horizontal
              inverted
              showsHorizontalScrollIndicator={false}
              data={QUICK_CATEGORIES}
              keyExtractor={(item) => item}
              contentContainerStyle={styles.categoryChipsRow}
              renderItem={({ item }) => {
                const active = category === item;
                return (
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => setCategory(active ? '' : item)}
                    style={[
                      styles.selectChip,
                      {
                        backgroundColor: active ? colors.primary : colors.surface,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text style={[styles.selectChipText, { color: active ? '#fff' : colors.text }]}>
                      {item}
                    </Text>
                  </TouchableOpacity>
                );
              }}
            />
            <TextInput
              style={[
                styles.input,
                { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface },
              ]}
              placeholder="یا دسته‌بندی دلخواه بنویسید..."
              placeholderTextColor={colors.textLight}
              value={category}
              onChangeText={setCategory}
            />

            {/* Description */}
            <View style={styles.labelRow}>
              <FileText color={colors.textLight} size={15} />
              <Text style={[styles.label, { color: colors.text, marginTop: 0, marginBottom: 0 }]}>
                توضیحات کوتاه (اختیاری)
              </Text>
            </View>
            <TextInput
              style={[
                styles.input,
                styles.textArea,
                { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface },
              ]}
              placeholder="یادداشت یا جزئیات بیشتر درباره این کار..."
              placeholderTextColor={colors.textLight}
              multiline
              value={description}
              onChangeText={setDescription}
            />

            {/* Reminder & Daily Routine Toggles */}
            <View
              style={[
                styles.sectionCard,
                { backgroundColor: colors.surface, borderColor: colors.border, marginBottom: 6 },
              ]}
            >
              <View style={styles.toggleRow}>
                <View style={styles.toggleInfo}>
                  <View style={styles.toggleTitleRow}>
                    <Bell color={colors.primary} size={17} />
                    <Text style={[styles.toggleTitle, { color: colors.text }]}>
                      یادآوری با اعلان محلی
                    </Text>
                  </View>
                  <Text style={[styles.toggleDesc, { color: colors.textLight }]}>
                    {time
                      ? `ارسال اعلان در ساعت ${toPersianNumbers(time)}`
                      : 'در صورت انتخاب‌نکردن ساعت، راس ساعت ۰۹:۰۰ یادآوری می‌شود'}
                  </Text>
                </View>
                <Switch
                  value={reminderEnabled || isRoutine}
                  onValueChange={setReminderEnabled}
                  disabled={isRoutine}
                  trackColor={{ false: colors.border, true: colors.primary }}
                  thumbColor="#fff"
                />
              </View>

              <View style={[styles.cascadeBlock, { borderTopColor: colors.border }]}>
                <View style={styles.toggleRow}>
                  <View style={styles.toggleInfo}>
                    <View style={styles.toggleTitleRow}>
                      <Repeat color={colors.primary} size={17} />
                      <Text style={[styles.toggleTitle, { color: colors.text }]}>
                        کار روتین (تکرار روزانه)
                      </Text>
                    </View>
                    <Text style={[styles.toggleDesc, { color: colors.textLight }]}>
                      این کار هر روز به‌صورت خودکار ثبت و یادآوری شود
                    </Text>
                  </View>
                  <Switch
                    value={isRoutine}
                    onValueChange={(val) => {
                      setIsRoutine(val);
                      if (val) setReminderEnabled(true);
                    }}
                    trackColor={{ false: colors.border, true: colors.primary }}
                    thumbColor="#fff"
                  />
                </View>
              </View>
            </View>
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: colors.border, backgroundColor: colors.background }]}>
            <TouchableOpacity
              style={[
                styles.saveBtn,
                { backgroundColor: title.trim() ? colors.primary : '#94a3b8' },
              ]}
              onPress={handleSave}
              disabled={!title.trim() || isLoading}
              activeOpacity={0.85}
            >
              {isLoading ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.saveBtnText}>
                  {editingTask ? 'به‌روزرسانی کار' : 'ذخیره کار'}
                </Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.cancelBtn, { backgroundColor: colors.surface }]}
              onPress={onClose}
              activeOpacity={0.75}
            >
              <Text style={[styles.cancelBtnText, { color: colors.textLight }]}>انصراف</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  container: {
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    maxHeight: '92%',
    ...shadows.sheet,
  },
  header: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  headerTextWrap: {
    flex: 1,
    alignItems: 'flex-end',
  },
  headerTitle: {
    fontFamily: 'Estedad-FD-Bold',
    fontWeight: 'bold',
    fontSize: 17,
    textAlign: 'right',
  },
  headerSubtitle: {
    fontFamily: 'Estedad-FD-Regular',
    fontSize: 12,
    marginTop: 2,
    textAlign: 'right',
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    padding: 20,
    paddingBottom: 24,
  },
  labelRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
    marginTop: 4,
  },
  label: {
    fontFamily: 'Estedad-FD-Bold',
    fontWeight: 'bold',
    fontSize: 13.5,
    marginBottom: 8,
    marginTop: 4,
    textAlign: 'right',
  },
  requiredBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  requiredText: {
    fontFamily: 'Estedad-FD-Medium',
    fontSize: 11,
  },
  input: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: 'Estedad-FD-Medium',
    fontSize: 14,
    marginBottom: 16,
    textAlign: 'right',
  },
  textArea: {
    minHeight: 84,
    textAlignVertical: 'top',
    marginTop: 4,
  },
  typesGrid: {
    flexDirection: 'row-reverse',
    gap: 10,
    marginBottom: 18,
  },
  typeChip: {
    flex: 1,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  priorityDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  typeText: {
    fontFamily: 'Estedad-FD-Bold',
    fontSize: 13,
  },
  row: {
    flexDirection: 'row-reverse',
    marginBottom: 16,
  },
  flex1: {
    flex: 1,
  },
  pickerBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    height: 48,
  },
  pickerValueText: {
    flex: 1,
    fontFamily: 'Estedad-FD-Medium',
    fontSize: 13.5,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  clearIconBtn: {
    padding: 4,
  },
  sectionCard: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: 14,
    marginBottom: 18,
    ...shadows.sm,
  },
  sectionHeaderRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  sectionTitle: {
    fontFamily: 'Estedad-FD-Bold',
    fontSize: 13.5,
    textAlign: 'right',
  },
  subLabelRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  subLabel: {
    fontFamily: 'Estedad-FD-Medium',
    fontSize: 12,
    marginBottom: 8,
    textAlign: 'right',
  },
  cascadeBlock: {
    borderTopWidth: 1,
    paddingTop: 12,
    marginTop: 12,
  },
  chipsScroll: {
    gap: 8,
    paddingVertical: 2,
  },
  selectChip: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  selectChipText: {
    fontFamily: 'Estedad-FD-Medium',
    fontSize: 12.5,
  },
  inlineLoader: {
    alignSelf: 'flex-end',
    marginVertical: 6,
  },
  emptyHint: {
    fontFamily: 'Estedad-FD-Regular',
    fontSize: 12,
    textAlign: 'right',
    paddingVertical: 4,
  },
  categoryChipsRow: {
    gap: 8,
    marginTop: 4,
    marginBottom: 10,
  },
  toggleRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  toggleInfo: {
    flex: 1,
    alignItems: 'flex-end',
  },
  toggleTitleRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
  },
  toggleTitle: {
    fontFamily: 'Estedad-FD-Bold',
    fontSize: 13.5,
    textAlign: 'right',
  },
  toggleDesc: {
    fontFamily: 'Estedad-FD-Regular',
    fontSize: 11.5,
    marginTop: 2,
    textAlign: 'right',
  },
  footer: {
    flexDirection: 'row-reverse',
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 1,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
  },
  cancelBtnText: {
    fontFamily: 'Estedad-FD-Bold',
    fontWeight: 'bold',
    fontSize: 14,
  },
  saveBtn: {
    flex: 2,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
  },
  saveBtnText: {
    color: '#fff',
    fontFamily: 'Estedad-FD-Bold',
    fontWeight: 'bold',
    fontSize: 14.5,
  },
});
