import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../context/ThemeContext';
import { spacing, radius } from '../../theme/tokens';
import { FONT_FAMILY } from '../../theme/typography';
import { ChevronRight, Calendar, Clock, MapPin, AlignLeft } from 'lucide-react-native';
import { toPersianNumbers } from '../../utils/date/jalaliHelper';

const CreateEventScreen = ({ navigation }: any) => {
  const { colors } = useTheme();
  const [eventType, setEventType] = useState('meeting');
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');

  const eventTypes = [
    { id: 'meeting', label: 'جلسه', color: colors.warning },
    { id: 'exam', label: 'آزمون', color: colors.danger },
    { id: 'workshop', label: 'کارگاه', color: colors.success },
    { id: 'other', label: 'سایر', color: colors.accent },
  ];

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
          <Text style={[styles.headerTitle, { color: colors.text }]}>ایجاد رویداد جدید</Text>
        </View>

        <View style={{ width: 38 }} />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View
            style={[
              styles.formCard,
              styles.softShadow,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {/* Title */}
            <View style={styles.inputGroup}>
              <Text style={[styles.label, { color: colors.text }]}>عنوان رویداد</Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.surfaceVariant,
                    borderColor: colors.border,
                    color: colors.text,
                  },
                ]}
                placeholder="مثلاً جلسه اولیا و مربیان"
                placeholderTextColor={colors.textMuted}
                value={title}
                onChangeText={setTitle}
                textAlign="right"
              />
            </View>

            {/* Event Type */}
            <View style={styles.inputGroup}>
              <Text style={[styles.label, { color: colors.text }]}>نوع رویداد</Text>
              <View style={[styles.segmentedWrap, { backgroundColor: colors.surfaceVariant }]}>
                {eventTypes.map((type) => {
                  const isSelected = eventType === type.id;
                  return (
                    <TouchableOpacity
                      key={type.id}
                      style={[
                        styles.typeBtn,
                        isSelected && [styles.softShadow, { backgroundColor: colors.primary }],
                      ]}
                      onPress={() => setEventType(type.id)}
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[
                          styles.typeBtnText,
                          { color: isSelected ? colors.textOnPrimary : colors.textLight },
                        ]}
                      >
                        {type.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Date & Time */}
            <View style={styles.row}>
              <View style={[styles.inputGroup, { flex: 1 }]}>
                <Text style={[styles.label, { color: colors.text }]}>تاریخ</Text>
                <TouchableOpacity
                  style={[
                    styles.iconInput,
                    { backgroundColor: colors.surfaceVariant, borderColor: colors.border },
                  ]}
                  activeOpacity={0.8}
                >
                  <Calendar color={colors.primary} size={18} />
                  <Text style={[styles.iconInputText, { color: colors.text }]}>
                    {toPersianNumbers('1405/07/25')}
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={[styles.inputGroup, { flex: 1 }]}>
                <Text style={[styles.label, { color: colors.text }]}>زمان</Text>
                <TouchableOpacity
                  style={[
                    styles.iconInput,
                    { backgroundColor: colors.surfaceVariant, borderColor: colors.border },
                  ]}
                  activeOpacity={0.8}
                >
                  <Clock color={colors.primary} size={18} />
                  <Text style={[styles.iconInputText, { color: colors.text }]}>
                    {toPersianNumbers('16:00 - 17:30')}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Location & School */}
            <View style={styles.inputGroup}>
              <Text style={[styles.label, { color: colors.text }]}>مکان / مدرسه (اختیاری)</Text>
              <View
                style={[
                  styles.iconInput,
                  { backgroundColor: colors.surfaceVariant, borderColor: colors.border },
                ]}
              >
                <MapPin color={colors.textLight} size={18} />
                <TextInput
                  style={[styles.flexInput, { color: colors.text }]}
                  placeholder="جستجو یا انتخاب مدرسه..."
                  placeholderTextColor={colors.textMuted}
                  value={location}
                  onChangeText={setLocation}
                  textAlign="right"
                />
              </View>
            </View>

            {/* Description */}
            <View style={[styles.inputGroup, { marginBottom: 0 }]}>
              <Text style={[styles.label, { color: colors.text }]}>توضیحات</Text>
              <View
                style={[
                  styles.textAreaContainer,
                  { backgroundColor: colors.surfaceVariant, borderColor: colors.border },
                ]}
              >
                <AlignLeft color={colors.textLight} size={18} style={styles.textAreaIcon} />
                <TextInput
                  style={[styles.textArea, { color: colors.text }]}
                  placeholder="توضیحات تکمیلی..."
                  placeholderTextColor={colors.textMuted}
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                  textAlign="right"
                  value={description}
                  onChangeText={setDescription}
                />
              </View>
            </View>
          </View>
        </ScrollView>

        {/* Save Button */}
        <View
          style={[
            styles.footer,
            { backgroundColor: colors.surface, borderTopColor: colors.border },
          ]}
        >
          <TouchableOpacity
            style={[styles.saveBtn, { backgroundColor: colors.primary }]}
            onPress={() => navigation.goBack()}
            activeOpacity={0.85}
          >
            <Text style={[styles.saveBtnText, { color: colors.textOnPrimary }]}>ذخیره رویداد</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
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
  },
  headerTitle: {
    fontSize: 17,
    fontFamily: FONT_FAMILY.bold,
    textAlign: 'center',
  },
  content: {
    padding: spacing.base,
    paddingBottom: spacing.xxl,
  },
  formCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.base,
  },
  inputGroup: {
    marginBottom: spacing.lg,
  },
  label: {
    fontSize: 13,
    fontFamily: FONT_FAMILY.bold,
    marginBottom: spacing.sm,
    textAlign: 'right',
  },
  input: {
    height: 46,
    borderRadius: radius.base,
    borderWidth: 1,
    paddingHorizontal: spacing.base,
    fontSize: 13.5,
    fontFamily: FONT_FAMILY.regular,
  },
  segmentedWrap: {
    flexDirection: 'row-reverse',
    borderRadius: radius.full,
    padding: 4,
    gap: 4,
  },
  typeBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: radius.full,
    justifyContent: 'center',
    alignItems: 'center',
  },
  typeBtnText: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.bold,
  },
  row: {
    flexDirection: 'row-reverse',
    gap: spacing.md,
  },
  iconInput: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    height: 46,
    borderRadius: radius.base,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  iconInputText: {
    fontSize: 13,
    fontFamily: FONT_FAMILY.medium,
    fontVariant: ['tabular-nums'],
  },
  flexInput: {
    flex: 1,
    height: '100%',
    fontSize: 13.5,
    fontFamily: FONT_FAMILY.regular,
  },
  textAreaContainer: {
    flexDirection: 'row-reverse',
    borderRadius: radius.base,
    borderWidth: 1,
    padding: spacing.md,
    minHeight: 108,
    gap: spacing.sm,
  },
  textAreaIcon: {
    marginTop: 4,
  },
  textArea: {
    flex: 1,
    fontSize: 13.5,
    fontFamily: FONT_FAMILY.regular,
    minHeight: 84,
    lineHeight: 22,
  },
  footer: {
    padding: spacing.base,
    borderTopWidth: 1,
  },
  saveBtn: {
    height: 50,
    borderRadius: radius.base,
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveBtnText: {
    fontSize: 15,
    fontFamily: FONT_FAMILY.bold,
  },
});

export default CreateEventScreen;
