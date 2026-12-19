import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { HERO_MUTED, HERO_TEXT, HeroCard, IconBadge, QuickAction, TransactionItem } from '@/components/domain';
import {
  AppText, Card, ChipRow, Divider, EmptyState, PressableScale, ProgressBar, Ring, SectionTitle, Skeleton, styles,
} from '@/components/ui';
import { Screen } from '@/components/ui/Screen';
import type { SavingDirection } from '@/domain/types';
import { useQuery } from '@/hooks/useQuery';
import { listGoals, totalSavings } from '@/repositories/savingsRepo';
import { listTransactions } from '@/repositories/transactionRepo';
import { spacing, useTheme } from '@/theme';
import { formatDate } from '@/utils/date';
import { formatIDR, formatPercent } from '@/utils/money';

export default function Savings() {
  const c = useTheme();
  const [filter, setFilter] = useState<SavingDirection | null>(null);
  const { data } = useQuery(async (db) => ({
    goals: await listGoals(db),
    total: await totalSavings(db),
    history: await listTransactions(db, { type: 'saving' }),
  }));

  const addSaving = (direction: SavingDirection, goalId?: string) =>
    router.push({ pathname: '/transaction/new', params: { type: 'saving', direction, goalId: goalId ?? '' } });

  if (!data) {
    return <Screen title="Tabungan"><Skeleton height={220} /><Skeleton height={140} /></Screen>;
  }
  const target = data.goals.reduce((sum, g) => sum + g.targetAmount, 0);
  const saved = data.goals.reduce((sum, g) => sum + g.saved, 0);
  const general = data.total - saved;
  const history = data.history.filter((t) => !filter || t.direction === filter).slice(0, 50);

  return (
    <Screen title="Tabungan" subtitle="Uang yang disisihkan, bukan pengeluaran">
      <Animated.View entering={FadeInDown.duration(350)}>
        <HeroCard colors={c.heroSaving}>
          <View style={{ gap: 2 }}>
            <AppText variant="small" color={HERO_MUTED}>Total tabungan terkumpul</AppText>
            <AppText variant="hero" color={HERO_TEXT} money numberOfLines={1} adjustsFontSizeToFit>{formatIDR(data.total)}</AppText>
            {general > 0 && <AppText variant="small" color={HERO_MUTED} money>Termasuk tabungan umum {formatIDR(general)}</AppText>}
          </View>
          {target > 0 && (
            <View style={{ gap: 6 }}>
              <ProgressBar percent={(saved / target) * 100} color="#FFFFFF" track="rgba(255,255,255,0.22)" />
              <AppText variant="tiny" color={HERO_MUTED} money>
                {formatPercent(Math.round((saved / target) * 1000) / 10)} dari total target {formatIDR(target)}
              </AppText>
            </View>
          )}
          <View style={[styles.row, { gap: spacing.sm }]}>
            <QuickAction icon="arrow-down" label="Setor" onPress={() => addSaving('deposit')} />
            <QuickAction icon="arrow-up" label="Tarik" onPress={() => addSaving('withdraw')} />
            <QuickAction icon="target" label="Target baru" onPress={() => router.push('/savings/goal')} />
          </View>
        </HeroCard>
      </Animated.View>

      <SectionTitle title="Target tabungan" action="Tambah" onAction={() => router.push('/savings/goal')} />
      {data.goals.length === 0 && (
        <Card>
          <EmptyState icon="target" title="Belum ada target" message="Tentukan tujuan seperti dana darurat atau liburan." action="Buat target" onAction={() => router.push('/savings/goal')} />
        </Card>
      )}
      {data.goals.map((goal, i) => {
        const percent = (goal.saved / goal.targetAmount) * 100;
        const done = percent >= 100;
        const color = done ? c.positive : c.saving;
        return (
          <Animated.View key={goal.id} entering={FadeInDown.delay(80 * (i + 1)).duration(350)}>
            <Card>
              <PressableScale
                onPress={() => router.push({ pathname: '/savings/goal', params: { id: goal.id } })}
                haptic={false}
                scaleTo={0.98}
                accessibilityRole="button"
                style={[styles.row, { gap: spacing.lg }]}>
                <Ring percent={percent} size={70} stroke={7} color={color}>
                  <AppText variant="small" money style={{ fontWeight: '800' }}>{formatPercent(Math.round(percent))}</AppText>
                </Ring>
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={[styles.row, { gap: spacing.sm }]}>
                    <IconBadge icon={goal.icon} color={color} size={26} />
                    <AppText variant="heading" numberOfLines={1} style={{ flex: 1 }}>{goal.name}</AppText>
                  </View>
                  <AppText variant="bold" money>{formatIDR(goal.saved)}</AppText>
                  <AppText variant="small" color={c.muted} money numberOfLines={1}>
                    {done ? 'Target tercapai 🎉' : `Kurang ${formatIDR(goal.targetAmount - goal.saved)}`}
                    {goal.targetDate ? ` · ${formatDate(goal.targetDate, 'd MMM yyyy')}` : ''}
                  </AppText>
                </View>
              </PressableScale>
              <View style={[styles.row, { gap: spacing.sm }]}>
                {[
                  { label: 'Setor', icon: 'arrow-down', dir: 'deposit' as const },
                  { label: 'Tarik', icon: 'arrow-up', dir: 'withdraw' as const },
                ].map((a) => (
                  <PressableScale key={a.label} onPress={() => addSaving(a.dir, goal.id)} accessibilityRole="button" accessibilityLabel={`${a.label} ${goal.name}`}
                    style={[styles.row, { flex: 1, justifyContent: 'center', gap: 6, minHeight: 42, borderRadius: 14, backgroundColor: c.savingSoft }]}>
                    <IconBadge icon={a.icon} color={c.saving} size={22} />
                    <AppText variant="bold" color={c.saving}>{a.label}</AppText>
                  </PressableScale>
                ))}
              </View>
            </Card>
          </Animated.View>
        );
      })}

      <SectionTitle title="Riwayat" />
      <ChipRow<SavingDirection | null>
        value={filter}
        onChange={setFilter}
        options={[{ value: null, label: 'Semua' }, { value: 'deposit', label: 'Penambahan', icon: 'arrow-down' }, { value: 'withdraw', label: 'Penarikan', icon: 'arrow-up' }]}
      />
      <Card style={{ paddingVertical: spacing.sm, gap: 0 }}>
        {history.length === 0 && <EmptyState icon="history" title="Belum ada riwayat" message="Setoran dan penarikan tabungan akan muncul di sini." />}
        {history.map((tx, i) => (
          <View key={tx.id}>
            {i > 0 && <Divider inset={56} />}
            <TransactionItem tx={tx} onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: tx.id } })} />
          </View>
        ))}
      </Card>
    </Screen>
  );
}
