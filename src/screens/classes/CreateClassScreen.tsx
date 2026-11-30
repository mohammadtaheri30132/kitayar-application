import React, { useState, useEffect, useCallback } from 'react';
import { 
  View, 
  Text, 
  TextInput, 
  TouchableOpacity, 
  StyleSheet, 
  ActivityIndicator, 
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  FlatList
} from 'react-native';
import { showWarning, showSuccess, showError } from '../../components/feedback';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronRight } from 'lucide-react-native';
import { api } from '../../api/axiosConfig';
import { COLORS } from '../../theme/colors';
import { getTodayJalali } from '../../utils/date/jalaliHelper';

const CreateClassScreen = ({ navigation }: any) => {
  const insets = useSafeAreaInsets();
  const [className, setClassName] = useState('');
  const [selectedCourse, setSelectedCourse] = useState<string | null>(null);
  const [selectedField, setSelectedField] = useState<string | null>(null);
  const [selectedGrade, setSelectedGrade] = useState<string | null>(null);
  const [academicYear, setAcademicYear] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [dbCourses, setDbCourses] = useState<any[]>([]);
  const [dbFields, setDbFields] = useState<any[]>([]);
  const [dbGrades, setDbGrades] = useState<any[]>([]);

  // School states
  const [dbSchools, setDbSchools] = useState<any[]>([]);
  const [selectedSchool, setSelectedSchool] = useState<string | null>(null);

  useEffect(() => {
    fetchCourses();
    
    // محاسبه سال تحصیلی
    const { jy, jm } = getTodayJalali();
    if (jm >= 7 && jm <= 12) {
      setAcademicYear(`${jy}-${jy + 1}`);
    } else {
      setAcademicYear(`${jy - 1}-${jy}`);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchSchools();
    }, [])
  );

  useEffect(() => {
    if (selectedCourse) {
      fetchFieldsAndGrades(selectedCourse);
    } else {
      setDbFields([]);
      setDbGrades([]);
      setSelectedField(null);
      setSelectedGrade(null);
    }
  }, [selectedCourse]);

  const fetchCourses = async () => {
    try {
      const res = await api.get('/teacher/builder/courses');
      if (res.data.success) {
        setDbCourses(res.data.data);
      }
    } catch (e) {
      console.warn(e);
    }
  };

  const fetchSchools = async () => {
    try {
      const res = await api.get('/teacher/schools');
      if (res.data.success) {
        setDbSchools(res.data.data);
      }
    } catch (e) {
      console.warn(e);
    }
  };

  const fetchFieldsAndGrades = async (courseId: string) => {
    try {
      const res = await api.get(`/teacher/builder/courses/${courseId}/fields-grades`);
      if (res.data.success) {
        const { fields, grades } = res.data.data;
        setDbFields(fields);
        setDbGrades(grades);
        
        if (fields.length > 0 && !fields.find((f: any) => f._id === selectedField)) {
          setSelectedField(null);
        }
        
        if (grades.length > 0 && selectedGrade && !grades.find((g: any) => g._id === selectedGrade)) {
          setSelectedGrade(null);
        }
      }
    } catch (e) {
      console.warn(e);
    }
  };

  const handleCreateClass = async () => {
    if (!selectedSchool) {
      showWarning('لطفاً مدرسه را انتخاب کنید.');
      return;
    }
    if (!className.trim()) {
      showWarning('لطفاً نام کلاس را وارد کنید.');
      return;
    }
    if (!selectedCourse || !selectedGrade) {
      showWarning('لطفاً دوره و پایه تحصیلی را انتخاب کنید.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await api.post('/teacher/classrooms', {
        schoolId: selectedSchool,
        name: className,
        course: selectedCourse,
        grade: selectedGrade,
        academicYear,
      });

      if (response.data.success) {
        showSuccess('کلاس جدید با موفقیت ایجاد شد!');
        navigation.goBack();
      }
    } catch (error: any) {
      const errorMessage = error.response?.data?.message || 'خطا در ساخت کلاس';
      showError(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderSelector = (items: any[], selectedId: string | null, onSelect: (id: string) => void) => (
    <FlatList 
      horizontal
      inverted
      data={items}
      keyExtractor={(item) => item._id}
      showsHorizontalScrollIndicator={false} 
      contentContainerStyle={styles.chipContainer}
      renderItem={({ item }) => {
        const isSelected = item._id === selectedId;
        return (
          <TouchableOpacity
            activeOpacity={0.7}
            style={[styles.chip, isSelected && styles.chipSelected]}
            onPress={() => onSelect(item._id)}
          >
            <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>
              {item.name}
            </Text>
          </TouchableOpacity>
        );
      }}
    />
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 14) }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <ChevronRight size={22} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>ایجاد کلاس جدید</Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContainer} keyboardShouldPersistTaps="handled">
        <View style={styles.formContainer}>
          
          <View style={styles.inputGroup}>
            <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={[styles.label, { marginBottom: 0 }]}>مدرسه <Text style={{ color: COLORS.error }}>*</Text></Text>
              <TouchableOpacity onPress={() => navigation.navigate('CreateSchoolScreen')}>
                <Text style={{ color: COLORS.primary, fontSize: 13, fontWeight: 'bold' }}>+ ایجاد مدرسه جدید</Text>
              </TouchableOpacity>
            </View>
            
            {dbSchools.length === 0 ? (
              <TouchableOpacity 
                style={styles.emptySchoolBtn}
                onPress={() => navigation.navigate('CreateSchoolScreen')}
              >
                <Text style={styles.emptySchoolText}>مدرسه‌ای یافت نشد. برای ایجاد کلیک کنید.</Text>
              </TouchableOpacity>
            ) : (
              <FlatList 
                horizontal
                inverted
                data={dbSchools}
                keyExtractor={(item) => item._id}
                showsHorizontalScrollIndicator={false} 
                contentContainerStyle={styles.chipContainer}
                renderItem={({ item }) => {
                  const isSelected = item._id === selectedSchool;
                  return (
                    <TouchableOpacity
                      activeOpacity={0.7}
                      style={[
                        styles.chip, 
                        isSelected && { backgroundColor: item.color || COLORS.primary, borderColor: item.color || COLORS.primary }
                      ]}
                      onPress={() => setSelectedSchool(item._id)}
                    >
                      <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>
                        {item.name}
                      </Text>
                    </TouchableOpacity>
                  );
                }}
              />
            )}
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>نام کلاس</Text>
            <TextInput
              style={styles.input}
              placeholder="مثال: کلاس الف - تیزهوشان"
              placeholderTextColor={COLORS.textLight}
              value={className}
              onChangeText={setClassName}
              textAlign="right"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>سال تحصیلی</Text>
            <TextInput
              style={[styles.input, { backgroundColor: '#f1f5f9', color: COLORS.textLight, fontWeight: 'bold' }]}
              value={academicYear}
              editable={false}
              textAlign="right"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>دوره تحصیلی</Text>
            {renderSelector(dbCourses, selectedCourse, setSelectedCourse)}
          </View>

          {dbFields.length > 0 && (
            <View style={styles.inputGroup}>
              <Text style={styles.label}>رشته تحصیلی</Text>
              {renderSelector(dbFields, selectedField, (id) => {
                setSelectedField(id);
                setSelectedGrade(null);
              })}
            </View>
          )}

          <View style={styles.inputGroup}>
            <Text style={styles.label}>پایه تحصیلی</Text>
            {dbGrades.filter(g => !selectedField || g.field === selectedField).length > 0 ? (
              renderSelector(dbGrades.filter(g => !selectedField || g.field === selectedField), selectedGrade, setSelectedGrade)
            ) : (
              <Text style={{ textAlign: 'left', color: COLORS.textLight, fontSize: 13, marginRight: 10 }}>بدون پایه (لطفاً ابتدا دوره و رشته را انتخاب کنید)</Text>
            )}
          </View>

        </View>
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity 
          style={[styles.button, isSubmitting && styles.buttonDisabled]} 
          onPress={handleCreateClass}
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <ActivityIndicator color={COLORS.surface} size="small" />
          ) : (
            <Text style={styles.buttonText}>ثبت و ایجاد کلاس</Text>
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 14,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.text, textAlign: 'center' },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 9999,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  
  scrollContainer: { flexGrow: 1, backgroundColor: COLORS.background, padding: 16, paddingBottom: 80 },
  formContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    elevation: 1,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
  },
  
  inputGroup: { marginBottom: 24 },
  label: { fontSize: 15, color: COLORS.text, marginBottom: 12, textAlign: 'right', fontWeight: 'bold' },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: COLORS.text,
    backgroundColor: '#f8fafc',
    textAlign: 'right',
  },
  
  chipContainer: {
    paddingVertical: 4,
  },
  chip: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 24,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginLeft: 10,
  },
  chipSelected: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  chipText: { fontSize: 14, color: COLORS.textLight, fontWeight: '600' },
  chipTextSelected: { color: COLORS.surface },

  emptySchoolBtn: {
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.primary,
    borderStyle: 'dashed',
    alignItems: 'center',
    backgroundColor: '#eff6ff'
  },
  emptySchoolText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: '500'
  },

  footer: {
    padding: 20,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  button: {
    backgroundColor: COLORS.primary,
    padding: 18,
    borderRadius: 14,
    alignItems: 'center',
  },
  buttonDisabled: { backgroundColor: COLORS.secondary, opacity: 0.7 },
  buttonText: { color: COLORS.surface, fontSize: 16, fontWeight: 'bold' },
});

export default CreateClassScreen;
