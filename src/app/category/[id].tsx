import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { AppText, Button, confirm, Field, Icon, Input, Loading, Segmented, styles } from '@/components/ui';
import { FormScreen } from '@/components/ui/Screen';
import type { Category, CategoryKind } from '@/domain/types';
import { useMutation } from '@/hooks/useMutation';
import { useQuery } from '@/hooks/useQuery';
import { categoryUsage, deleteCategory, getCategory, saveCategory, setCategoryArchived } from '@/repositories/categoryRepo';
import { spacing, useTheme } from '@/theme';

const ICONS = [
  'silverware-fork-knife', 'coffee', 'gas-station', 'bus', 'car-wrench', 'motorbike', 'shopping', 'tshirt-crew',
  'home-variant', 'receipt', 'flash', 'wifi', 'cellphone', 'movie-open', 'gamepad-variant', 'airplane',
  'heart-pulse', 'dumbbell', 'school', 'book-open-variant', 'baby-carriage', 'paw', 'gift', 'hand-heart',
  'briefcase', 'store', 'cash-plus', 'chart-line', 'dots-horizontal-circle', 'star',
];
const COLORS = ['#2E7D5B', '#2F6FB2', '#8D5A3B', '#C0567A', '#5C7A29', '#6B5BB5', '#D08A1E', '#C6453D', '#4C6470', '#2F8F83'];

export default function CategoryScreen() {
  const { id, kind } = useLocalSearchParams<{ id: string; kind?: CategoryKind }>();
  const isNew = id === 'new';
  const { data, error } = useQuery(
    async (db) => ({
      category: isNew ? null : await getCategory(db, id),
      usage: isNew ? { transactions: 0, allocations: 0 } : await categoryUsage(db, id),
    }),
    id,
  );
  if (!data) return <FormScreen><Loading error={error} height={300} /></FormScreen>;
  const used = data.usage.transactions + data.usage.allocations > 0;
  return <CategoryForm category={data.category} used={used} defaultKind={kind ?? 'expense'} />;
}

function CategoryForm({ category, used, defaultKind }: { category: Category | null; used: boolean; defaultKind: CategoryKind }) {
  const c = useTheme();
  const { run, busy } = useMutation();
  const [name, setName] = useState(category?.name ?? '');
  const [icon, setIcon] = useState(category?.icon ?? ICONS[0]);
  const [color, setColor] = useState(category?.color ?? COLORS[0]);
  const [kind, setKind] = useState<CategoryKind>(category?.kind ?? defaultKind);

  const [isDaily, setIsDaily] = useState(category?.isDaily ?? false);

  // No `category!.x` in handlers: React Compiler reads such paths during render,
  // which crashes when `category` is null (new category).
  const categoryId = category?.id ?? '';
  const archived = category?.archived ?? false;

  const save = async () => {
    if (await run((db) => saveCategory(db, { name, icon, color, kind, isDaily }, category?.id))) router.back();
  };
  const remove = () =>
    confirm('Hapus kategori?', name, 'Hapus', async () => {
      if (await run((db) => deleteCategory(db, categoryId))) router.back();
    });
  const archive = async () => {
    if (await run((db) => setCategoryArchived(db, categoryId, !archived))) router.back();
  };

  return (
    <FormScreen footer={<Button title="Simpan kategori" icon="check" onPress={save} disabled={busy} />}>
      <View style={{ alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm }}>
        <View style={{ width: 76, height: 76, borderRadius: 26, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={36} color="#FFFFFF" />
        </View>
        <AppText variant="heading">{name.trim() || 'Kategori baru'}</AppText>
      </View>
      {!category && (
        <Segmented<CategoryKind>
          value={kind}
          onChange={setKind}
          options={[{ value: 'expense', label: 'Pengeluaran' }, { value: 'income', label: 'Pemasukan' }]}
        />
      )}
      <Field label="Nama kategori">
        <Input value={name} onChangeText={setName} maxLength={40} placeholder="Contoh: Hewan peliharaan" />
      </Field>
      {kind === 'expense' && (
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <AppText variant="bold">Tampilkan jatah harian</AppText>
            <AppText variant="small" color={c.muted}>Cocok untuk makan atau bensin, bukan tagihan bulanan.</AppText>
          </View>
          <Switch accessibilityLabel="Tampilkan jatah harian" value={isDaily} onValueChange={setIsDaily}
            trackColor={{ true: c.primary, false: c.border }} thumbColor="#FFFFFF" />
        </View>
      )}
      <Field label="Ikon">
        <View style={styles.wrap}>
          {ICONS.map((i) => (
            <Pressable
              key={i}
              onPress={() => setIcon(i)}
              accessibilityRole="button"
              accessibilityLabel={i}
              accessibilityState={{ selected: i === icon }}
              style={{
                width: 50, height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center',
                backgroundColor: i === icon ? `${color}26` : c.card, borderWidth: 2, borderColor: i === icon ? color : 'transparent',
              }}>
              <Icon name={i} color={color} />
            </Pressable>
          ))}
        </View>
      </Field>
      <Field label="Warna">
        <View style={styles.wrap}>
          {COLORS.map((value) => (
            <Pressable
              key={value}
              onPress={() => setColor(value)}
              accessibilityRole="button"
              accessibilityLabel={`Warna ${value}`}
              accessibilityState={{ selected: value === color }}
              style={{
                width: 40, height: 40, borderRadius: 20, backgroundColor: value, alignItems: 'center', justifyContent: 'center',
              }}>
              {value === color && <Icon name="check" size={20} color="#FFFFFF" />}
            </Pressable>
          ))}
        </View>
      </Field>
      {category && !used && <Button title="Hapus kategori" variant="danger" icon="trash-can-outline" onPress={remove} />}
      {category && (used || category.archived) && (
        <>
          <Button title={category.archived ? 'Aktifkan kembali' : 'Arsipkan kategori'} variant="soft" onPress={archive} />
          {used && (
            <AppText variant="small" color={c.muted}>
              Kategori ini sudah dipakai di transaksi atau budget, jadi tidak bisa dihapus. Arsipkan agar tidak muncul
              di pilihan tanpa menghilangkan history.
            </AppText>
          )}
        </>
      )}
    </FormScreen>
  );
}
