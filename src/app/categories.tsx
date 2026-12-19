import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { IconBadge } from '@/components/domain';
import { AppText, Button, Card, Divider, Icon, Loading, PressableScale, Segmented, styles } from '@/components/ui';
import { FormScreen } from '@/components/ui/Screen';
import type { CategoryKind } from '@/domain/types';
import { useQuery } from '@/hooks/useQuery';
import { listCategories } from '@/repositories/categoryRepo';
import { spacing, useTheme } from '@/theme';

export default function Categories() {
  const c = useTheme();
  const [kind, setKind] = useState<CategoryKind>('expense');
  const { data, error } = useQuery((db) => listCategories(db, { includeArchived: true }));
  const open = (id: string) => router.push({ pathname: '/category/[id]', params: { id, kind } });

  return (
    <FormScreen footer={<Button title="Tambah kategori" icon="plus" onPress={() => open('new')} />}>
      <Segmented<CategoryKind>
        value={kind}
        onChange={setKind}
        options={[{ value: 'expense', label: 'Pengeluaran' }, { value: 'income', label: 'Pemasukan' }]}
      />
      {!data ? <Loading error={error} /> : (
        <Card style={{ paddingVertical: spacing.sm, gap: 0 }}>
          {data.filter((cat) => cat.kind === kind).map((cat, i) => (
            <View key={cat.id}>
              {i > 0 && <Divider inset={52} />}
              <PressableScale onPress={() => open(cat.id)} haptic={false} scaleTo={0.98} accessibilityRole="button"
                style={[styles.row, { paddingVertical: 10, opacity: cat.archived ? 0.6 : 1 }]}>
                <IconBadge icon={cat.icon} color={cat.color} size={40} />
                <AppText variant="bold" style={{ flex: 1 }}>{cat.name}</AppText>
                {cat.archived && <AppText variant="small" color={c.muted}>Diarsipkan</AppText>}
                <Icon name="chevron-right" color={c.muted} size={20} />
              </PressableScale>
            </View>
          ))}
        </Card>
      )}
    </FormScreen>
  );
}
