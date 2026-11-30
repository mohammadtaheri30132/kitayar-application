import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { useTheme } from './../../context/ThemeContext';
import { ChevronRight, Plus, Users } from 'lucide-react-native';
import { PlanningService } from './../../api/planningService';

const ManageClassesScreen = ({ navigation }: any) => {
  const { colors } = useTheme();
  const [classes, setClasses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchClasses = async () => {
    try {
      const res = await PlanningService.getClasses();
      if (res.success) setClasses(res.data);
    } catch (e) {
      console.warn(e);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchClasses();
    }, [])
  );

  const toPersianDigits = (str: string | number) => {
    if (!str) return '';
    const farsiDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
    return str.toString().replace(/\d/g, (x) => farsiDigits[parseInt(x, 10)]);
  };

  const renderClass = ({ item }: { item: any }) => (
    <TouchableOpacity 
      style={[styles.classCard, { backgroundColor: colors.surface }]}
      onPress={() => navigation.navigate('ClassDetailsScreen', { classroom: item, classId: item._id, className: item.name })}
    >
      <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
        <Text style={[styles.className, { color: colors.text, marginBottom: 0 }]}>{item.name}</Text>
        {item.code ? (
          <View style={{ backgroundColor: '#eff6ff', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, borderWidth: 1, borderColor: '#bfdbfe' }}>
            <Text style={{ fontSize: 11, color: '#1d4ed8', fontFamily: 'Estedad-FD-Bold', fontWeight: 'bold' }}>
              کد: {toPersianDigits(item.code)}
            </Text>
          </View>
        ) : null}
      </View>
      <View style={styles.detailRow}>
        <Users color={colors.textLight} size={14} />
        <Text style={[styles.detailText, { color: colors.textLight }]}>
          {item.course?.name || item.subjectName || 'درس نامشخص'} {item.grade?.name || item.gradeName ? `· ${item.grade?.name || item.gradeName}` : ''}
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <ChevronRight color={colors.text} size={24} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>کلاس‌های من</Text>
        <TouchableOpacity 
          style={styles.addBtn}
          onPress={() => navigation.navigate('CreateClassScreen')}
        >
          <Plus color={colors.primary} size={24} />
        </TouchableOpacity>
      </View>
      
      {loading ? (
        <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />
      ) : classes.length === 0 ? (
        <Text style={[styles.emptyText, { color: colors.textLight }]}>هیچ کلاسی ثبت نشده است.</Text>
      ) : (
        <FlatList
          data={classes}
          renderItem={renderClass}
          keyExtractor={item => item._id}
          contentContainerStyle={styles.listContent}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  backBtn: { padding: 4 },
  addBtn: { padding: 4 },
  headerTitle: { fontSize: 18, fontWeight: 'bold', fontFamily: 'Estedad-FD-Bold' },
  listContent: { padding: 16 },
  classCard: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  className: { fontSize: 16, fontWeight: 'bold', fontFamily: 'Estedad-FD-Bold', marginBottom: 8 },
  detailRow: { flexDirection: 'row', alignItems: 'center' },
  detailText: { fontSize: 13, fontFamily: 'Estedad-FD-Regular', marginLeft: 4 },
  emptyText: { textAlign: 'center', marginTop: 40, fontFamily: 'Estedad-FD-Regular', fontSize: 14 },
});

export default ManageClassesScreen;
