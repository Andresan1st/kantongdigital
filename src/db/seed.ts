import type { CategoryKind } from '@/domain/types';

interface Seed { id: string; name: string; icon: string; color: string; kind: CategoryKind }
const expense = (id: string, name: string, icon: string, color: string): Seed => ({ id, name, icon, color, kind: 'expense' });
const income = (id: string, name: string, icon: string, color: string): Seed => ({ id, name, icon, color, kind: 'income' });

// Icon names are MaterialCommunityIcons glyphs.
export const DEFAULT_CATEGORIES: Seed[] = [
  expense('cat-makan', 'Makan', 'silverware-fork-knife', '#2E7D5B'),
  expense('cat-transport', 'Bensin / Transportasi', 'gas-station', '#2F6FB2'),
  expense('cat-kopi', 'Kopi / Nongkrong', 'coffee', '#8D5A3B'),
  expense('cat-belanja', 'Belanja', 'shopping', '#C0567A'),
  expense('cat-rumah', 'Kebutuhan Rumah', 'home-variant', '#5C7A29'),
  expense('cat-tagihan', 'Tagihan', 'receipt', '#6B5BB5'),
  expense('cat-hiburan', 'Hiburan', 'movie-open', '#D08A1E'),
  expense('cat-kesehatan', 'Kesehatan', 'heart-pulse', '#C6453D'),
  expense('cat-kendaraan', 'Kendaraan', 'car-wrench', '#4C6470'),
  expense('cat-lain', 'Lain-lain', 'dots-horizontal-circle', '#7A8580'),
  income('cat-gaji', 'Gaji', 'briefcase', '#164B3C'),
  income('cat-bonus', 'Bonus', 'gift', '#2F8F83'),
  income('cat-usaha', 'Usaha', 'store', '#3D7EA6'),
  income('cat-masuk-lain', 'Pemasukan Lain', 'cash-plus', '#6A8D73'),
];
