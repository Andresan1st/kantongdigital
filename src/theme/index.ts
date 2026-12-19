import { Platform, useColorScheme, type ViewStyle } from 'react-native';
import { useAppStore } from '@/store/useAppStore';

type Gradient = readonly [string, string, string];

const light = {
  dark: false,
  bg: '#F3F5F4',
  card: '#FFFFFF',
  cardAlt: '#F7F9F8',
  text: '#0E1B16',
  muted: '#6B7A73',
  subtle: '#9AA6A0',
  border: '#E7ECEA',
  primary: '#164B3C',
  onPrimary: '#FFFFFF',
  accentText: '#164B3C',
  soft: '#E5F1EB',
  softText: '#1E6B52',
  positive: '#1C8A5A',
  positiveSoft: '#E3F4EB',
  warning: '#E8821C',
  warningSoft: '#FDF1E2',
  danger: '#D2483F',
  dangerSoft: '#FCE9E7',
  saving: '#2D6CB5',
  savingSoft: '#E6EFFA',
  hero: ['#2A7A5F', '#164B3C', '#0E3328'] as Gradient,
  heroSaving: ['#2F78C4', '#1D4F8A', '#14385F'] as Gradient,
  overlay: 'rgba(8,20,16,0.45)',
};

export type Colors = typeof light;

const dark: Colors = {
  dark: true,
  bg: '#0B110F',
  card: '#151D1A',
  cardAlt: '#1A2420',
  text: '#ECF2EF',
  muted: '#98A6A0',
  subtle: '#6D7B75',
  border: '#24302B',
  primary: '#2A7A5F',
  onPrimary: '#FFFFFF',
  accentText: '#7FD3AE',
  soft: '#1A2D25',
  softText: '#8FDCB9',
  positive: '#5BC995',
  positiveSoft: '#173025',
  warning: '#F4A24C',
  warningSoft: '#33261A',
  danger: '#F07C73',
  dangerSoft: '#3A1F1C',
  saving: '#74AEE8',
  savingSoft: '#182838',
  hero: ['#25715A', '#174D3D', '#0F3027'],
  heroSaving: ['#2A6BAE', '#1C4878', '#122F50'],
  overlay: 'rgba(0,0,0,0.6)',
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { sm: 10, md: 14, lg: 20, xl: 26, pill: 999 };

export const fonts = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
};

export const fontForWeight = (weight?: string | number) => {
  const w = Number(weight === 'bold' ? 700 : weight === 'normal' ? 400 : weight ?? 400);
  if (w >= 800) return fonts.extrabold;
  if (w >= 700) return fonts.bold;
  if (w >= 600) return fonts.semibold;
  if (w >= 500) return fonts.medium;
  return fonts.regular;
};

/** Soft elevation for cards; dark mode relies on borders instead. */
export const shadow = (c: Colors, level: 1 | 2 = 1): ViewStyle =>
  c.dark
    ? {}
    : Platform.select({
        ios: { shadowColor: '#0B2A20', shadowOpacity: level === 1 ? 0.06 : 0.14, shadowRadius: level === 1 ? 12 : 18, shadowOffset: { width: 0, height: level === 1 ? 4 : 8 } },
        default: { elevation: level === 1 ? 2 : 8, shadowColor: '#0B2A20' },
      })!;

export function useTheme(): Colors {
  const system = useColorScheme();
  const preference = useAppStore((s) => s.settings.theme);
  const scheme = preference === 'system' ? system : preference;
  return scheme === 'dark' ? dark : light;
}
