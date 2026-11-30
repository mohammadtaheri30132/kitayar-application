export const lightColors = {
  primary: '#2563eb', // آبی اصلی (برند)
  secondary: '#3b82f6', // آبی روشن‌تر
  background: '#f8fafc', // پس‌زمینه صفحات
  surface: '#ffffff', // رنگ کارت‌ها و باکس‌ها
  surfaceVariant: '#f1f5f9', // سطوح ثانویه و فیلدها
  text: '#1e293b', // متن اصلی
  textLight: '#64748b', // متن فرعی
  textMuted: '#94a3b8', // متن بسیار کم‌رنگ / placeholder
  textOnPrimary: '#ffffff',
  error: '#ef4444', // خطاها
  errorBackground: '#fef2f2',
  border: '#e2e8f0', // حاشیه‌ها
  borderSubtle: '#f1f5f9',
  iconBackground: 'rgba(37, 99, 235, 0.1)',
  shadow: '#000000',
  success: '#10b981',
  successBackground: '#ecfdf5',
  warning: '#f59e0b',
  warningBackground: '#fffbeb',
  info: '#0284c7',
  infoBackground: '#f0f9ff',
  card: '#ffffff',
  backdrop: 'rgba(15, 23, 42, 0.55)',
  disabled: '#cbd5e1',
  disabledText: '#94a3b8',
  textSecondary: '#64748b',
  textPrimary: '#1e293b',
  primaryLight: 'rgba(37, 99, 235, 0.08)',
  primarySoft: 'rgba(37, 99, 235, 0.15)',
  primaryDark: '#1d4ed8',
  infoLight: 'rgba(2, 132, 199, 0.1)',
  surfaceSubtle: '#f1f5f9',
  surfaceGlass: '#ffffff',
  accent: '#6366f1',
  accentLight: 'rgba(99, 102, 241, 0.1)',
  accentSoft: 'rgba(99, 102, 241, 0.18)',
  accentDark: '#4338ca',
  borderLight: '#f1f5f9',
  borderDark: '#cbd5e1',
  danger: '#ef4444',
  dangerLight: '#fef2f2',
  dangerBorder: 'rgba(239, 68, 68, 0.2)',
  successLight: '#ecfdf5',
  warningLight: '#fffbeb',
  inServiceBg: '#DBEAFE',
  inServicePrimary: '#1E40AF',
  inServiceBorder: '#BFDBFE',
  inServiceCardBg: '#FFFFFF',
  headerSandBg: '#FFFFFF',
  headerSandBorder: '#E2E8F0',
  headerSandWave: '#2563EB',
  headerSandBadge: '#2563EB',
  headerSandText: '#0F172A',
  headerSandMuted: '#2563EB',
  headerSandDivider: '#E2E8F0',
  navGradientStart: '#072B54',
  navGradientMid: '#094382',
  navGradientEnd: '#072B54',
  navActiveBg: '#F5F8FC',
  navActiveTint: '#1463FF',
  navInactiveTint: '#FFFFFF',
  navDivider: 'rgba(255, 255, 255, 0.2)',
};

export const darkColors = {
  primary: '#3b82f6', // آبی اصلی
  secondary: '#60a5fa', // آبی ثانویه
  background: '#0f172a', // پس‌زمینه صفحات
  surface: '#1e293b', // کارت‌ها
  surfaceVariant: '#334155',
  text: '#f8fafc', // متن اصلی
  textLight: '#94a3b8', // متن فرعی
  textMuted: '#64748b',
  textOnPrimary: '#ffffff',
  error: '#f87171', // خطاها
  errorBackground: 'rgba(239, 68, 68, 0.15)',
  border: '#334155', // حاشیه‌ها
  borderSubtle: '#1e293b',
  iconBackground: 'rgba(59, 130, 246, 0.2)',
  shadow: '#000000',
  success: '#34d399',
  successBackground: 'rgba(16, 185, 129, 0.15)',
  warning: '#fbbf24',
  warningBackground: 'rgba(245, 158, 11, 0.15)',
  info: '#38bdf8',
  infoBackground: 'rgba(2, 132, 199, 0.15)',
  card: '#1e293b',
  backdrop: 'rgba(0, 0, 0, 0.75)',
  disabled: '#475569',
  disabledText: '#64748b',
  textSecondary: '#94a3b8',
  textPrimary: '#f8fafc',
  primaryLight: 'rgba(59, 130, 246, 0.15)',
  primarySoft: 'rgba(59, 130, 246, 0.25)',
  primaryDark: '#2563eb',
  infoLight: 'rgba(56, 189, 248, 0.15)',
  surfaceSubtle: '#334155',
  surfaceGlass: '#1e293b',
  accent: '#818cf8',
  accentLight: 'rgba(129, 140, 248, 0.15)',
  accentSoft: 'rgba(129, 140, 248, 0.25)',
  accentDark: '#6366f1',
  borderLight: '#1e293b',
  borderDark: '#475569',
  danger: '#f87171',
  dangerLight: 'rgba(239, 68, 68, 0.15)',
  dangerBorder: 'rgba(248, 113, 113, 0.3)',
  successLight: 'rgba(16, 185, 129, 0.15)',
  warningLight: 'rgba(245, 158, 11, 0.15)',
  inServiceBg: '#1e293b',
  inServicePrimary: '#3b82f6',
  inServiceBorder: '#334155',
  inServiceCardBg: '#0f172a',
  headerSandBg: '#1E293B',
  headerSandBorder: '#334155',
  headerSandWave: '#60A5FA',
  headerSandBadge: '#3B82F6',
  headerSandText: '#F8FAFC',
  headerSandMuted: '#60A5FA',
  headerSandDivider: '#334155',
  navGradientStart: '#072B54',
  navGradientMid: '#094382',
  navGradientEnd: '#072B54',
  navActiveBg: '#F5F8FC',
  navActiveTint: '#1463FF',
  navInactiveTint: '#FFFFFF',
  navDivider: 'rgba(255, 255, 255, 0.2)',
};

// Fallback for existing components that directly import COLORS
export const COLORS = lightColors;

export type ThemeColors = typeof lightColors;

// پالت رنگ نرم و هماهنگ با تم اپلیکیشن برای یادداشت‌ها
export const NOTE_PALETTE = [
  '#eff6ff', // آبی بسیار ملایم (هماهنگ با برند)
  '#eef2ff', // نیلی ملایم
  '#ecfdf5', // سبز نعنایی ملایم
  '#fdf2f8', // صورتی ملایم
  '#fff7ed', // هلوئی ملایم
  '#fef9c3', // زرد بسیار ملایم
  '#ffffff', // سفید خالص
];

const LEGACY_NOTE_COLOR_MAP: Record<string, string> = {
  '#fef08a': '#fef9c3',
  '#fefce8': '#fef9c3',
  '#bae6fd': '#eff6ff',
  '#bbf7d0': '#ecfdf5',
  '#fecdd3': '#fdf2f8',
  '#fff1f2': '#fdf2f8',
  '#e9d5ff': '#eef2ff',
  '#f5f3ff': '#eef2ff',
  '#fed7aa': '#fff7ed',
  '#f8fafc': '#ffffff',
};

export function resolveHarmonizedNoteColor(rawColor?: string, isDark = false): string {
  if (isDark) return darkColors.surface;
  if (!rawColor) return lightColors.surface;
  const normalized = rawColor.trim().toLowerCase();
  return LEGACY_NOTE_COLOR_MAP[normalized] || rawColor;
}