import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { useTheme } from '../../context/ThemeContext';
import { spacing, radius } from '../../theme/tokens';
import { FONT_FAMILY } from '../../theme/typography';
import { toPersianNumbers } from '../../utils/date/jalaliHelper';
import { ChevronRight, Plus, FileText, MoreVertical } from 'lucide-react-native';
import { PlanningService, DailyNote } from '../../api/planningService';
import { resolveHarmonizedNoteColor } from '../../theme/colors';

const DailyNotesScreen = ({ navigation }: any) => {
  const { colors, isDark } = useTheme();
  const [notesState, setNotesState] = useState<DailyNote[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchNotes = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const res = await PlanningService.getNotes();
      if (res.success && res.data) {
        setNotesState(res.data);
      }
    } catch (err) {
      console.warn('Failed to fetch notes', err);
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchNotes();
    }, [fetchNotes])
  );

  useEffect(() => {
    fetchNotes();
  }, [fetchNotes]);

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
          <Text style={[styles.headerTitle, { color: colors.text }]}>یادداشت‌های روزانه</Text>
          <Text style={[styles.headerSubtitle, { color: colors.textLight }]}>
            {toPersianNumbers(String(notesState.length))} یادداشت ثبت‌شده
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.headerActionPill, { backgroundColor: colors.primary }]}
          onPress={() => navigation.navigate('AddNoteScreen')}
          activeOpacity={0.85}
        >
          <Plus color={colors.textOnPrimary} size={16} />
          <Text style={[styles.headerActionText, { color: colors.textOnPrimary }]}>افزودن</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={fetchNotes}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
      >
        {notesState.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              styles.softShadow,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={[styles.emptyIconCircle, { backgroundColor: colors.primaryLight }]}>
              <FileText color={colors.primary} size={28} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>هنوز یادداشتی ثبت نشده است</Text>
            <Text style={[styles.emptySub, { color: colors.textLight }]}>
              نکات مهم کلاس‌ها، جلسات و یادداشت‌های شخصی خود را اینجا بنویسید.
            </Text>
            <TouchableOpacity
              style={[styles.emptyAddBtn, { borderColor: colors.primary }]}
              onPress={() => navigation.navigate('AddNoteScreen')}
              activeOpacity={0.8}
            >
              <Plus color={colors.primary} size={18} />
              <Text style={[styles.emptyAddText, { color: colors.primary }]}>افزودن نوشته</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.notesGrid}>
            {notesState.map((note: any, index: number) => (
              <TouchableOpacity
                key={note._id || String(index)}
                style={[
                  styles.noteCard,
                  styles.softShadow,
                  {
                    backgroundColor: resolveHarmonizedNoteColor(note.color, isDark),
                    borderColor: colors.border,
                  },
                ]}
                activeOpacity={0.82}
                onPress={() => navigation.navigate('AddNoteScreen', { note })}
              >
                <View style={styles.noteHeader}>
                  <Text style={[styles.noteDate, { color: colors.textLight }]}>
                    {toPersianNumbers(note.date || '')}
                  </Text>
                  <MoreVertical color={colors.textLight} size={15} />
                </View>

                {note.classId && note.classId.name ? (
                  <View style={[styles.classPill, { backgroundColor: colors.surface }]}>
                    <Text style={[styles.classPillText, { color: colors.textSecondary }]} numberOfLines={1}>
                      {note.classId.name}
                    </Text>
                  </View>
                ) : null}

                {note.title ? (
                  <Text style={[styles.noteTitle, { color: colors.text }]} numberOfLines={1}>
                    {note.title}
                  </Text>
                ) : null}
                <Text style={[styles.noteContent, { color: colors.textSecondary }]} numberOfLines={4}>
                  {note.content}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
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
  content: {
    padding: spacing.base,
    paddingBottom: spacing.xxxl,
  },
  emptyCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.xl,
    alignItems: 'center',
    marginTop: spacing.xl,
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
  emptySub: {
    fontSize: 12.5,
    fontFamily: FONT_FAMILY.regular,
    textAlign: 'center',
    lineHeight: 21,
  },
  emptyAddBtn: {
    marginTop: spacing.md,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    borderWidth: 1.5,
  },
  emptyAddText: {
    fontSize: 13,
    fontFamily: FONT_FAMILY.bold,
  },
  notesGrid: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  noteCard: {
    width: '48%',
    padding: spacing.base,
    borderRadius: radius.base,
    borderWidth: 1,
    gap: spacing.xs,
  },
  noteHeader: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  noteDate: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.medium,
    fontVariant: ['tabular-nums'],
  },
  classPill: {
    alignSelf: 'flex-end',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
    marginBottom: spacing.xs,
  },
  classPillText: {
    fontSize: 10.5,
    fontFamily: FONT_FAMILY.medium,
  },
  noteTitle: {
    fontSize: 14,
    fontFamily: FONT_FAMILY.bold,
    textAlign: 'right',
  },
  noteContent: {
    fontSize: 12.5,
    fontFamily: FONT_FAMILY.regular,
    lineHeight: 21,
    textAlign: 'right',
  },
});

export default DailyNotesScreen;
