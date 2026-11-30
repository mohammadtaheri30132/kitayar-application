import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  NativeModules,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { useTheme } from '../../context/ThemeContext';
import { spacing, radius } from '../../theme/tokens';
import { FONT_FAMILY } from '../../theme/typography';
import {
  ChevronRight,
  Plus,
  Check,
  Clock,
  MapPin,
  User,
  CheckSquare,
  Pencil,
  Trash2,
} from 'lucide-react-native';
import { toPersianNumbers, getTodayJalali, formatJalaliStandard } from '../../utils/date/jalaliHelper';
import { PlanningService, TeacherTask } from '../../api/planningService';
import AddTaskModal from '../../components/planning/AddTaskModal';
import { showConfirm } from '../../components/feedback';

const TasksScreen = ({ navigation }: any) => {
  const { colors } = useTheme();
  const [activeTab, setActiveTab] = useState<'all' | 'today' | 'future' | 'done'>('today');
  const [isAddModalVisible, setIsAddModalVisible] = useState(false);
  const [editingTask, setEditingTask] = useState<TeacherTask | null>(null);
  const [tasksState, setTasksState] = useState<TeacherTask[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const { jy, jm, jd } = getTodayJalali();
  const todayStr = formatJalaliStandard(jy, jm, jd);

  const fetchTasks = useCallback(async () => {
    try {
      const res = await PlanningService.getTasks();
      if (res.success && res.data) {
        setTasksState(res.data);
      }
    } catch {
      // خطای شبکه توسط سرویس مدیریت می‌شود
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchTasks();
    }, [fetchTasks])
  );

  const handleSaveTask = async (taskData: any) => {
    if (editingTask?._id) {
      const res = await PlanningService.updateTask(editingTask._id, taskData);
      setEditingTask(null);
      await fetchTasks();
      return res?.data;
    }
    const res = await PlanningService.createTask(taskData);
    await fetchTasks();
    return res?.data;
  };

  const handleToggleDone = async (task: TeacherTask) => {
    if (task._id) {
      const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
      if (nextStatus === 'completed') {
        NativeModules.LocalNotification?.cancelNotification?.(String(task._id)).catch(() => {});
      }
      await PlanningService.updateTask(task._id, { status: nextStatus });
      await fetchTasks();
    }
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
        setTasksState((prev) => prev.filter((t) => t._id !== taskId));
        NativeModules.LocalNotification?.cancelNotification?.(String(taskId)).catch(() => {});
        try {
          await PlanningService.deleteTask(taskId);
          await fetchTasks();
        } catch {
          await fetchTasks();
        }
      },
    });
  };

  const tasks = useMemo(() => {
    switch (activeTab) {
      case 'today':
        return tasksState.filter((t) => t.dueDate === todayStr && t.status !== 'completed');
      case 'future':
        return tasksState.filter((t) => t.dueDate && t.dueDate > todayStr && t.status !== 'completed');
      case 'done':
        return tasksState.filter((t) => t.status === 'completed');
      default:
        return tasksState;
    }
  }, [activeTab, tasksState, todayStr]);

  const remainingCount = useMemo(
    () => tasksState.filter((t) => t.status !== 'completed').length,
    [tasksState]
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      {/* هدر استاندارد سبک اکستنشن */}
      <View
        style={[
          styles.header,
          styles.softShadow,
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
          <Text style={[styles.headerTitle, { color: colors.text }]}>مدیریت کارها</Text>
          <Text style={[styles.headerSubtitle, { color: colors.textLight }]}>
            {toPersianNumbers(String(remainingCount))} کار باقی‌مانده
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.headerActionPill, { backgroundColor: colors.primary }]}
          onPress={() => {
            setEditingTask(null);
            setIsAddModalVisible(true);
          }}
          activeOpacity={0.85}
        >
          <Plus color={colors.textOnPrimary} size={16} />
          <Text style={[styles.headerActionText, { color: colors.textOnPrimary }]}>افزودن</Text>
        </TouchableOpacity>
      </View>

      {/* تب‌های کپسولی */}
      <View style={styles.tabsOuter}>
        <View style={[styles.segmentedControlWrap, { backgroundColor: colors.surfaceVariant }]}>
          {[
            { id: 'all', label: 'همه' },
            { id: 'today', label: 'امروز' },
            { id: 'future', label: 'آینده' },
            { id: 'done', label: 'انجام‌شده' },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[
                  styles.segmentedTabBtn,
                  isActive && [styles.softShadow, { backgroundColor: colors.primary }],
                ]}
                onPress={() => setActiveTab(tab.id as any)}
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
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchTasks();
            }}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
      >
        {tasks.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              styles.softShadow,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={[styles.emptyIconCircle, { backgroundColor: colors.primaryLight }]}>
              <CheckSquare color={colors.primary} size={26} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>کاری در این بخش ثبت نشده است</Text>
            <Text style={[styles.emptySub, { color: colors.textLight }]}>
              با دکمه «+ افزودن» در بالای صفحه می‌توانید کار جدید ثبت کنید.
            </Text>
          </View>
        ) : (
          tasks.map((task, idx) => {
            const isDone = task.status === 'completed';
            return (
              <TouchableOpacity
                key={task._id || `${task.title}_${idx}`}
                style={[
                  styles.taskCard,
                  styles.softShadow,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
                activeOpacity={0.8}
                onPress={() => handleToggleDone(task)}
              >
                <View
                  style={[
                    styles.circleCheckbox,
                    { borderColor: isDone ? colors.primary : colors.borderDark },
                    isDone && { backgroundColor: colors.primary },
                  ]}
                >
                  {isDone && <Check color={colors.textOnPrimary} size={13} strokeWidth={3} />}
                </View>

                <View style={styles.taskInfo}>
                  <Text
                    style={[
                      styles.taskTitle,
                      { color: isDone ? colors.textLight : colors.text },
                      isDone && { textDecorationLine: 'line-through' },
                    ]}
                  >
                    {task.title}
                  </Text>

                  <View style={styles.taskMetaRow}>
                    {task.dueDate ? (
                      <View style={[styles.metaPill, { backgroundColor: colors.surfaceVariant }]}>
                        <Clock color={colors.textLight} size={12} />
                        <Text style={[styles.metaPillText, { color: colors.textLight }]}>
                          {toPersianNumbers(
                            task.time ? `${task.dueDate} • ${task.time}` : task.dueDate
                          )}
                        </Text>
                      </View>
                    ) : null}

                    {task.forWhere ? (
                      <View style={[styles.metaPill, { backgroundColor: colors.surfaceVariant }]}>
                        <MapPin color={colors.textLight} size={12} />
                        <Text style={[styles.metaPillText, { color: colors.textLight }]}>
                          {task.forWhere}
                        </Text>
                      </View>
                    ) : null}

                    {task.forWhom ? (
                      <View style={[styles.metaPill, { backgroundColor: colors.surfaceVariant }]}>
                        <User color={colors.textLight} size={12} />
                        <Text style={[styles.metaPillText, { color: colors.textLight }]}>
                          {task.forWhom}
                        </Text>
                      </View>
                    ) : null}

                    {task.priority === 'urgent' && !isDone && (
                      <View style={[styles.priorityBadge, { backgroundColor: colors.dangerLight }]}>
                        <Text style={[styles.priorityText, { color: colors.danger }]}>فوری</Text>
                      </View>
                    )}
                    {task.priority === 'important' && !isDone && (
                      <View style={[styles.priorityBadge, { backgroundColor: colors.warningLight }]}>
                        <Text style={[styles.priorityText, { color: colors.warning }]}>مهم</Text>
                      </View>
                    )}
                  </View>
                </View>

                <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 10 }}>
                  <TouchableOpacity
                    onPress={() => {
                      setEditingTask(task);
                      setIsAddModalVisible(true);
                    }}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Pencil color={colors.primary} size={17} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => handleDeleteTask(task)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Trash2 color={colors.danger} size={17} />
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>

      <AddTaskModal
        visible={isAddModalVisible}
        onClose={() => {
          setIsAddModalVisible(false);
          setEditingTask(null);
        }}
        onSave={handleSaveTask}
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
  tabsOuter: {
    paddingHorizontal: spacing.base,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
  },
  segmentedControlWrap: {
    flexDirection: 'row-reverse',
    borderRadius: radius.full,
    padding: 4,
    gap: 4,
  },
  segmentedTabBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentedTabText: {
    fontSize: 12,
  },
  content: {
    padding: spacing.base,
    paddingBottom: spacing.xxxl,
    gap: spacing.md,
  },
  emptyCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.xl,
    alignItems: 'center',
    marginTop: spacing.lg,
    gap: spacing.sm,
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 14.5,
    fontFamily: FONT_FAMILY.bold,
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.regular,
    textAlign: 'center',
    lineHeight: 20,
  },
  taskCard: {
    flexDirection: 'row-reverse',
    alignItems: 'flex-start',
    padding: spacing.base,
    borderRadius: radius.base,
    borderWidth: 1,
    gap: spacing.md,
  },
  circleCheckbox: {
    width: 22,
    height: 22,
    borderRadius: radius.full,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2,
  },
  taskInfo: {
    flex: 1,
    gap: spacing.sm,
  },
  taskTitle: {
    fontSize: 14.5,
    fontFamily: FONT_FAMILY.bold,
    textAlign: 'right',
    lineHeight: 22,
  },
  taskMetaRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  metaPill: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  metaPillText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.medium,
    fontVariant: ['tabular-nums'],
  },
  priorityBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  priorityText: {
    fontSize: 10.5,
    fontFamily: FONT_FAMILY.bold,
  },
});

export default TasksScreen;
