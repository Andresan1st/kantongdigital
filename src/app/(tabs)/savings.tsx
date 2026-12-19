import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { HeadlineCard, IconBadge, ON_HEADLINE, TransactionItem } from '@/components/domain';
import { SavingsBalanceSheet } from '@/components/domain/SavingsBalanceSheet';
import {
  AppText, Button, Card, Divider, EmptyState, Loading, PressableScale, ProgressBar, SectionTitle, styles,
} from '@/components/ui';
import { Screen } from '@/components/ui/Screen';
import type { SavingDirection } from '@/domain/types';
import { useQuery } from '@/hooks/useQuery';
import { listGoals, totalSavings } from '@/repositories/savingsRepo';
import { listTransactions } from '@/repositories/transactionRepo';
import { useFilterStore } from '@/store/useFilterStore';
import { spacing, useTheme } from '@/theme';
import { formatDate } from '@/utils/date';
import { formatIDR } from '@/utils/money';

export default function Savings() {
  const c = useTheme();
  const setFilters = useFilterStore((s) => s.set);
  const resetFilters = useFilterStore((s) => s.reset);
  const [open, setOpen] = useState(false);
  const { data, error } = useQuery(async (db) => ({
    goals: await listGoals(db),
    total: await totalSavings(db),
    history: await listTransactions(db, { type: 'saving', limit: 10 }),
  }));

  const addSaving = (direction: SavingDirection) =>
    router.push({ pathname: '/transaction/new', params: { type: 'saving', direction } });

  if (!data) return <Screen title="Tabungan"><Loading error={error} /></Screen>;

  const general = data.total - data.goals.reduce((sum, g) => sum + g.saved, 0);
  const isNew = data.history.length === 0;

  return (
    <Screen title="Tabungan">
      <HeadlineCard
        label="Tabungan sekarang"
        value={formatIDR(data.total)}
        note={data.goals.length > 0 && general > 0 ? `${formatIDR(general)} di luar target` : undefined}
        right={
          <Pressable onPress={() => setOpen(true)} hitSlop={14} accessibilityRole="button">
            <AppText variant="small" color={ON_HEADLINE} style={{ fontWeight: '700', textDecorationLine: 'underline' }}>
              {isNew ? 'Isi saldo awal' : 'Sesuaikan saldo'}
            </AppText>
          </Pressable>
        }
      />
      <View style={[styles.row, { gap: spacing.sm }]}>
        <Button title="Setor" icon="arrow-down" onPress={() => addSaving('deposit')} style={{ flex: 1 }} />
        <Button title="Tarik" icon="arrow-up" variant="soft" onPress={() => addSaving('withdraw')} style={{ flex: 1 }} />
      </View>

      <SectionTitle title="Target" action="Tambah" onAction={() => router.push('/savings/goal')} />
      {data.goals.length === 0 ? (
        <AppText color={c.muted}>Opsional. Buat target kalau kamu menabung untuk tujuan tertentu, misalnya dana darurat.</AppText>
      ) : (
        <Card style={{ paddingVertical: spacing.xs, gap: 0 }}>
          {data.goals.map((goal, i) => {
            const done = goal.saved >= goal.targetAmount;
            return (
              <View key={goal.id}>
                {i > 0 && <Divider inset={52} />}
                <PressableScale onPress={() => router.push({ pathname: '/savings/goal', params: { id: goal.id } })}
                  haptic={false} scaleTo={0.98} accessibilityRole="button" style={[styles.row, { paddingVertical: spacing.md }]}>
                  <IconBadge icon={goal.icon} color={c.saving} size={40} />
                  <View style={{ flex: 1, gap: 6 }}>
                    <View style={[styles.rowBetween, { gap: spacing.sm }]}>
                      <AppText variant="bold" numberOfLines={1} style={{ flexShrink: 1 }}>{goal.name}</AppText>
                      <AppText variant="bold" money>{formatIDR(goal.saved)}</AppText>
                    </View>
                    <ProgressBar percent={(goal.saved / goal.targetAmount) * 100} color={done ? c.positive : c.saving} height={7} />
                    <AppText variant="small" color={c.muted} money>
                      {done ? 'Target tercapai' : `Kurang ${formatIDR(goal.targetAmount - goal.saved)}`}
                      {goal.targetDate ? `, tenggat ${formatDate(goal.targetDate)}` : ''}
                    </AppText>
                  </View>
                </PressableScale>
              </View>
            );
          })}
        </Card>
      )}

      <SectionTitle title="Riwayat tabungan" action={isNew ? undefined : 'Lihat semua'}
        onAction={() => {
          resetFilters();
          setFilters({ type: 'saving', dateMode: 'all' });
          router.navigate('/transactions');
        }} />
      <Card style={{ paddingVertical: spacing.sm, gap: 0 }}>
        {isNew && <EmptyState icon="piggy-bank-outline" title="Belum ada tabungan" message="Isi saldo awal kalau kamu sudah punya tabungan." />}
        {data.history.map((tx, i) => (
          <View key={tx.id}>
            {i > 0 && <Divider inset={56} />}
            <TransactionItem tx={tx} onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: tx.id } })} />
          </View>
        ))}
      </Card>

      {open && <SavingsBalanceSheet total={data.total} onClose={() => setOpen(false)} />}
    </Screen>
  );
}
