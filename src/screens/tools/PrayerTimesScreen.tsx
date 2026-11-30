import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  NativeModules,
  Platform,
  ScrollView,
  Modal,
  FlatList,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MapPin, Clock, Sun, Sunrise, Sunset, Moon, Search, Check, X } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { FONT_FAMILY } from '../../theme/typography';
import { radius, spacing } from '../../theme/tokens';
import { ToolHeader } from '../../components/common/ToolHeader';
import { PatternBackground } from '../../components/common/PatternBackground';
import { toPersianNumbers } from '../../utils/date/jalaliHelper';
import { PRAYER_CITY_STORAGE_KEY } from '../../components/prayertimes/PrayerTimesWidget';
import iranCitiesData from '../../data/iranCities.json';

const { PrayerTimesModule } = NativeModules;

interface CityOption {
  province: string;
  cityName: string;
  lat: number;
  lon: number;
}

const DEFAULT_CITY: CityOption = {
  province: 'تهران',
  cityName: 'تهران',
  lat: 35.6892,
  lon: 51.389,
};

const PrayerTimesScreen = () => {
  const { colors, isDark } = useTheme();
  const [city, setCity] = useState<CityOption>(DEFAULT_CITY);
  const [times, setTimes] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const [cityModalVisible, setCityModalVisible] = useState(false);
  const [selectedProvince, setSelectedProvince] = useState<string>('تهران');
  const [searchQuery, setSearchQuery] = useState('');

  const loadCityAndTimes = useCallback(async () => {
    setLoading(true);
    try {
      let activeCity: CityOption = DEFAULT_CITY;
      const savedRaw = await AsyncStorage.getItem(PRAYER_CITY_STORAGE_KEY);
      if (savedRaw) {
        const parsed = JSON.parse(savedRaw);
        if (parsed?.cityName && parsed?.lat && parsed?.lon) {
          activeCity = {
            province: parsed.province || parsed.cityName,
            cityName: parsed.cityName,
            lat: parsed.lat,
            lon: parsed.lon,
          };
        }
      } else if (Platform.OS === 'android' && PrayerTimesModule?.getLastSelectedCity) {
        const nativeCity = await PrayerTimesModule.getLastSelectedCity().catch(() => null);
        if (nativeCity?.cityName && nativeCity?.lat && nativeCity?.lon) {
          activeCity = {
            province: nativeCity.province || nativeCity.cityName,
            cityName: nativeCity.cityName,
            lat: nativeCity.lat,
            lon: nativeCity.lon,
          };
        }
      }

      setCity(activeCity);
      setSelectedProvince(activeCity.province);

      if (Platform.OS === 'android' && PrayerTimesModule?.getTodayPrayerTimes) {
        const res = await PrayerTimesModule.getTodayPrayerTimes(activeCity.lat, activeCity.lon);
        if (res) setTimes(res);
      } else if (Platform.OS === 'android' && PrayerTimesModule?.getTodayPrayerTimesForSelectedCity) {
        const res = await PrayerTimesModule.getTodayPrayerTimesForSelectedCity();
        if (res) setTimes(res);
      }
    } catch (err) {
      console.warn('Error loading prayer times:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadCityAndTimes();
    }, [loadCityAndTimes])
  );

  const handleSelectCity = async (province: string, cityObj: any) => {
    const nextCity: CityOption = {
      province,
      cityName: cityObj.name,
      lat: cityObj.lat,
      lon: cityObj.lon,
    };
    setCity(nextCity);
    setCityModalVisible(false);
    setSearchQuery('');
    try {
      await AsyncStorage.setItem(PRAYER_CITY_STORAGE_KEY, JSON.stringify(nextCity));
      PrayerTimesModule?.setSelectedCity?.(province, cityObj.name)?.catch?.(() => {});
      if (Platform.OS === 'android' && PrayerTimesModule?.getTodayPrayerTimes) {
        const res = await PrayerTimesModule.getTodayPrayerTimes(nextCity.lat, nextCity.lon);
        if (res) setTimes(res);
      }
    } catch {}
  };

  const filteredCities = useMemo(() => {
    const q = searchQuery.trim();
    if (q) {
      const results: Array<{ province: string; city: any }> = [];
      (iranCitiesData as any[]).forEach((prov) => {
        (prov.cities || []).forEach((c: any) => {
          if (c.name.includes(q) || prov.province.includes(q)) {
            results.push({ province: prov.province, city: c });
          }
        });
      });
      return results;
    }
    const provObj = (iranCitiesData as any[]).find((p) => p.province === selectedProvince);
    return (provObj?.cities || []).map((c: any) => ({ province: selectedProvince, city: c }));
  }, [selectedProvince, searchQuery]);

  const prayerRows = useMemo(
    () => [
      {
        key: 'fajr',
        label: 'اذان صبح (فجر)',
        desc: 'سحرگاه و آغاز وقت نماز صبح',
        time: times?.fajr || '--:--',
        accent: '#0284c7',
        Icon: Sunrise,
      },
      {
        key: 'sunrise',
        label: 'طلوع آفتاب',
        desc: 'پایان وقت فضیلت نماز صبح',
        time: times?.sunrise || '--:--',
        accent: '#f59e0b',
        Icon: Sun,
      },
      {
        key: 'dhuhr',
        label: 'اذان ظهر',
        desc: 'زوال خورشید و وقت نماز ظهر',
        time: times?.dhuhr || '--:--',
        accent: '#10b981',
        Icon: Sun,
      },
      {
        key: 'sunset',
        label: 'غروب آفتاب',
        desc: 'پایان وقت نماز عصر',
        time: times?.sunset || '--:--',
        accent: '#ea580c',
        Icon: Sunset,
      },
      {
        key: 'maghrib',
        label: 'اذان مغرب',
        desc: 'آغاز وقت نماز مغرب',
        time: times?.maghrib || '--:--',
        accent: '#8b5cf6',
        Icon: Sunset,
      },
      {
        key: 'isha',
        label: 'اذان عشاء',
        desc: 'اقامه نماز عشاء',
        time: times?.isha || '--:--',
        accent: '#6366f1',
        Icon: Moon,
      },
      {
        key: 'midnight',
        label: 'نیمه‌شب شرعی',
        desc: 'پایان وقت نماز عشاء',
        time: times?.midnight || '--:--',
        accent: '#475569',
        Icon: Clock,
      },
    ],
    [times]
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <ToolHeader
        title="اوقات شرعی"
        subtitle={`محاسبه آفلاین به افق ${city.cityName}`}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* کارت شهر و تاریخ */}
        <View
          style={[
            styles.cityCard,
            styles.softShadow,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.cityInfoCol}>
            <View style={styles.cityTitleRow}>
              <MapPin color={colors.primary} size={18} />
              <Text style={[styles.cityNameText, { color: colors.text }]}>
                {city.cityName} ({city.province})
              </Text>
            </View>
            {times?.shamsiDate ? (
              <Text style={[styles.dateSubText, { color: colors.textLight }]}>
                {toPersianNumbers(times.shamsiDate)}
                {times?.hijriDate ? `  •  ${toPersianNumbers(times.hijriDate)}` : ''}
              </Text>
            ) : null}
          </View>

          <TouchableOpacity
            style={[styles.changeCityBtn, { backgroundColor: colors.primaryLight }]}
            onPress={() => setCityModalVisible(true)}
            activeOpacity={0.8}
          >
            <Text style={[styles.changeCityText, { color: colors.primary }]}>تغییر شهر</Text>
          </TouchableOpacity>
        </View>

        {/* کارت رویداد بعدی */}
        <View style={[styles.heroCard, { backgroundColor: colors.primary }]}>
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: colors.shadow, opacity: isDark ? 0.34 : 0.28 },
            ]}
          />
          <PatternBackground opacity={0.045} />
          <View style={styles.heroTopRow}>
            <View style={styles.heroLabelBadge}>
              <Clock color="#ffffff" size={14} />
              <Text style={styles.heroLabelText}>
                رویداد بعدی: {times?.nextPrayerName || 'در حال محاسبه...'}
              </Text>
            </View>
          </View>

          {loading ? (
            <ActivityIndicator color="#ffffff" size="small" style={{ marginVertical: 14 }} />
          ) : (
            <Text style={styles.heroTimeText}>
              {toPersianNumbers(times?.nextPrayerTime || '--:--')}
            </Text>
          )}

          {times?.nextPrayerRemaining ? (
            <View style={styles.remainingPill}>
              <Text style={styles.remainingText}>
                زمان باقی‌مانده: {toPersianNumbers(times.nextPrayerRemaining)}
              </Text>
            </View>
          ) : null}
        </View>

        {/* لیست اوقات شرعی */}
        <View style={styles.listWrap}>
          {prayerRows.map((row) => {
            const IconComp = row.Icon;
            return (
              <View
                key={row.key}
                style={[
                  styles.timeRowCard,
                  styles.softShadow,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.rowRightGroup}>
                  <View style={[styles.accentBar, { backgroundColor: row.accent }]} />
                  <View
                    style={[
                      styles.rowIconBox,
                      { backgroundColor: `${row.accent}15` },
                    ]}
                  >
                    <IconComp color={row.accent} size={18} />
                  </View>
                  <View style={styles.rowTextCol}>
                    <Text style={[styles.rowTitle, { color: colors.text }]}>{row.label}</Text>
                    <Text style={[styles.rowDesc, { color: colors.textLight }]}>{row.desc}</Text>
                  </View>
                </View>

                <Text style={[styles.rowTimeText, { color: colors.text }]}>
                  {toPersianNumbers(row.time)}
                </Text>
              </View>
            );
          })}
        </View>

        <Text style={[styles.footerNote, { color: colors.textLight }]}>
          محاسبه بر مبنای استاندارد مؤسسه ژئوفیزیک دانشگاه تهران (فجر ۱۷.۷°، عشاء ۱۴°، مغرب ۴.۵° زیر افق).
        </Text>
      </ScrollView>

      {/* مودال انتخاب استان و شهرستان */}
      <Modal
        visible={cityModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setCityModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, { backgroundColor: colors.background }]}>
            <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>انتخاب شهر اوقات شرعی</Text>
              <TouchableOpacity
                onPress={() => setCityModalVisible(false)}
                style={[styles.modalCloseBtn, { backgroundColor: colors.surface }]}
              >
                <X color={colors.text} size={20} />
              </TouchableOpacity>
            </View>

            <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
              <View
                style={[
                  styles.searchBox,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Search color={colors.textLight} size={18} />
                <TextInput
                  style={[styles.searchInput, { color: colors.text }]}
                  placeholder="جستجوی نام شهر یا استان..."
                  placeholderTextColor={colors.textLight}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                />
              </View>

              {!searchQuery.trim() && (
                <FlatList
                  horizontal
                  inverted
                  showsHorizontalScrollIndicator={false}
                  data={iranCitiesData as any[]}
                  keyExtractor={(item) => item.province}
                  contentContainerStyle={styles.provinceListContent}
                  renderItem={({ item }) => {
                    const active = item.province === selectedProvince;
                    return (
                      <TouchableOpacity
                        style={[
                          styles.provChip,
                          {
                            backgroundColor: active ? colors.primary : colors.surface,
                            borderColor: active ? colors.primary : colors.border,
                          },
                        ]}
                        onPress={() => setSelectedProvince(item.province)}
                      >
                        <Text
                          style={[
                            styles.provChipText,
                            { color: active ? '#ffffff' : colors.text },
                          ]}
                        >
                          {item.province}
                        </Text>
                      </TouchableOpacity>
                    );
                  }}
                />
              )}
            </View>

            <FlatList
              data={filteredCities}
              keyExtractor={(item, idx) => `${item.province}_${item.city.name}_${idx}`}
              contentContainerStyle={{ padding: 16, gap: 8 }}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => {
                const isSelected =
                  item.city.name === city.cityName && item.province === city.province;
                return (
                  <TouchableOpacity
                    style={[
                      styles.cityPickRow,
                      {
                        backgroundColor: isSelected
                          ? colors.primaryLight
                          : isDark
                          ? colors.surface
                          : '#ffffff',
                        borderColor: isSelected ? colors.primary : colors.border,
                      },
                    ]}
                    onPress={() => handleSelectCity(item.province, item.city)}
                  >
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={[styles.cityPickName, { color: colors.text }]}>
                        {item.city.name}
                      </Text>
                      <Text style={[styles.cityPickProv, { color: colors.textLight }]}>
                        استان {item.province}
                      </Text>
                    </View>
                    {isSelected && <Check color={colors.primary} size={18} />}
                  </TouchableOpacity>
                );
              }}
            />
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
  scrollContent: {
    padding: spacing.base,
    paddingBottom: 32,
  },
  cityCard: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.base,
    borderRadius: radius.lg,
    borderWidth: 1,
    marginBottom: spacing.md,
  },
  cityInfoCol: {
    flex: 1,
    alignItems: 'flex-end',
  },
  cityTitleRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
  },
  cityNameText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 15,
    textAlign: 'right',
  },
  dateSubText: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 11.5,
    marginTop: 4,
    textAlign: 'right',
  },
  changeCityBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.md,
  },
  changeCityText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 12.5,
  },
  heroCard: {
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    alignItems: 'flex-end',
    overflow: 'hidden',
  },
  heroTopRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  heroLabelBadge: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
  },
  heroLabelText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 13.5,
    color: 'rgba(255,255,255,0.95)',
  },
  heroTimeText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 38,
    color: '#ffffff',
    marginTop: 10,
    marginBottom: 10,
    fontVariant: ['tabular-nums'],
  },
  remainingPill: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.full,
  },
  remainingText: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12,
    color: '#ffffff',
    fontVariant: ['tabular-nums'],
  },
  listWrap: {
    gap: 10,
  },
  timeRowCard: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  rowRightGroup: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  accentBar: {
    width: 4,
    height: 30,
    borderRadius: 4,
  },
  rowIconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTextCol: {
    flex: 1,
    alignItems: 'flex-end',
  },
  rowTitle: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 14,
    textAlign: 'right',
  },
  rowDesc: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 11.5,
    marginTop: 2,
    textAlign: 'right',
  },
  rowTimeText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 17,
    fontVariant: ['tabular-nums'],
  },
  footerNote: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 11,
    textAlign: 'center',
    marginTop: spacing.lg,
    lineHeight: 18,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    height: '82%',
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 16,
  },
  modalCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBox: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONT_FAMILY.medium,
    fontSize: 13.5,
    textAlign: 'right',
  },
  provinceListContent: {
    gap: 8,
    paddingBottom: 8,
  },
  provChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  provChipText: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12,
  },
  cityPickRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  cityPickName: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 14,
  },
  cityPickProv: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 11.5,
    marginTop: 2,
  },
});

export default PrayerTimesScreen;
