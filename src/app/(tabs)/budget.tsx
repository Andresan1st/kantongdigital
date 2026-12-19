import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { CategoryBudgetRow, IconBadge, statusColor } from '@/components/domain';
import {
  AppText, Button, Card, Divider, EmptyState, Icon, MonthSwitcher, PressableScale, ProgressBar, Ring, SectionTitle, Segmented, Skeleton, styles,
} from '@/components/ui';
import { Screen } from '@/components/ui/Screen';
import type { CategoryKind } from '@/domain/types';
import { useMutation } from '@/hooks/useMutation';
import { useQuery } from '@/hooks/useQuery';
import { copyBudget } from '@/repositories/budgetRepo';
import { loadMonth } from '@/services/financeService';
import { useAppStore } from '@/store/useAppStore';
import { radius, spacing, useTheme } from '@/theme';
import { formatPeriod, periodOf } from '@/utils/date';
import { formatIDR, formatPercent } from '@/utils/money';

export default function Budget() {
  const c = useTheme();
  const today = useAppStore((s) => s.today);
  const [chosen, setChosen] = useState<string | null>(null);
  const period = chosen ?? periodOf(today);
  const [kind, setKind] = useState<CategoryKind>('expense');
  const { run, busy } = useMutation();
  const { data } = useQuery((db) => loadMonth(db, period, today), `${period}|${today}`);

  const openSetup = () => router.push({ pathname: '/budget/setup', params: { period } });
  const openCategory = (id: string) => router.push({ pathname: '/category/[id]', params: { id, kind } });

  const ready = data?.period === period;
  const budget = ready ? data.budget : undefined;
  const previousPeriod = data?.previousBudget?.period;
  const allocated = budget?.allocations.reduce((sum, a) => sum + a.amount, 0) ?? 0;
  const allocPercent = budget?.totalBudget ? (allocated / budget.totalBudget) * 100 : 0;

  return (
    <Screen title="Budget" subtitle="Rencana keuangan bulanan">
      <MonthSwitcher period={period} onChange={setChosen} />

      {!ready ? (
        <Skeleton height={220} />
      ) : !budget ? (
        <Card>
          <EmptyState icon="wallet-plus-outline" title="Belum ada budget" message={`Buat rencana pemasukan, tabungan, dan budget untuk ${formatPeriod(period)}.`} />
          {previousPeriod && (
            <Button title={`Salin dari ${formatPeriod(previousPeriod)}`} icon="content-copy" disabled={busy} onPress={() => run((db) => copyBudget(db, previousPeriod, period))} />
          )}
          <Button title="Buat budget baru" variant="soft" icon="plus" onPress={openSetup} />
        </Card>
      ) : (
        <>
          <Animated.View entering={FadeInDown.duration(350)}>
            <Card>
              <View style={[styles.row, { gap: spacing.lg }]}>
                <Ring percent={data.total.percent} size={96} stroke={10} color={statusColor(c, data.total.status)}>
                  <AppText variant="heading" money>{formatPercent(Math.round(data.total.percent))}</AppText>
                </Ring>
                <View style={{ flex: 1, gap: 4 }}>
                  <AppText variant="small" color={c.muted}>Sisa budget</AppText>
                  <AppText variant="display" money numberOfLines={1} adjustsFontSizeToFit color={data.total.remaining < 0 ? c.danger : c.text}>
                    {formatIDR(data.total.remaining)}
                  </AppText>
                  <AppText variant="small" color={c.muted} money>Terpakai {formatIDR(data.summary.expense)} dari {formatIDR(budget.totalBudget)}</AppText>
                </View>
              </View>
              <Divider />
              <View style={[styles.row, { gap: 0 }]}>
                {[
                  { label: 'Rencana pemasukan', value: budget.plannedIncome, icon: 'arrow-bottom-left', color: c.positive },
                  { label: 'Rencana tabungan', value: budget.plannedSaving, icon: 'piggy-bank-outline', color: c.saving },
                ].map((s, i) => (
                  <View key={s.label} style={[styles.row, { flex: 1, gap: spacing.sm, paddingLeft: i ? spacing.md : 0, borderLeftWidth: i ? 1 : 0, borderLeftColor: c.border }]}>
                    <IconBadge icon={s.icon} color={s.color} size={34} />
                    <View style={{ flex: 1 }}>
                      <AppText variant="tiny" color={c.muted} numberOfLines={1}>{s.label}</AppText>
                      <AppText variant="bold" money numberOfLines={1} adjustsFontSizeToFit>{formatIDR(s.value)}</AppText>
                    </View>
                  </View>
                ))}
              </View>
              <View style={{ gap: 6 }}>
                <View style={styles.rowBetween}>
                  <AppText variant="small" color={c.muted}>Dialokasikan ke kategori</AppText>
                  <AppText variant="small" money style={{ fontWeight: '700' }} color={allocated > budget.totalBudget ? c.danger : c.text}>
                    {formatIDR(allocated)}
                  </AppText>
                </View>
                <ProgressBar percent={allocPercent} color={allocated > budget.totalBudget ? c.danger : c.saving} height={6} />
                <AppText variant="tiny" color={allocated > budget.totalBudget ? c.danger : c.subtle}>
                  {allocated > budget.totalBudget
                    ? `Alokasi melebihi total budget ${formatIDR(allocated - budget.totalBudget)}`
                    : `Belum dialokasikan ${formatIDR(budget.totalBudget - allocated)}`}
                </AppText>
              </View>
              <Button title="Ubah budget" icon="pencil-outline" variant="soft" onPress={openSetup} />
            </Card>
          </Animated.View>

          <SectionTitle title="Pemakaian per kategori" />
          <Card style={{ gap: spacing.sm }}>
            {data.categoryRows.length === 0 && <AppText color={c.muted}>Belum ada alokasi kategori.</AppText>}
            {data.categoryRows.map(({ category, ...row }, i) => (
              <View key={category.id} style={{ gap: spacing.sm }}>
                {i > 0 && <Divider />}
                <CategoryBudgetRow category={category} {...row} onPress={openSetup} />
              </View>
            ))}
          </Card>
        </>
      )}

      <SectionTitle title="Kelola kategori" action="Tambah" onAction={() => openCategory('new')} />
      <Segmented<CategoryKind>
        value={kind}
        onChange={setKind}
        options={[{ value: 'expense', label: 'Pengeluaran' }, { value: 'income', label: 'Pemasukan' }]}
      />
      <Card style={{ paddingVertical: spacing.sm, gap: 0 }}>
        {data?.categories
          .filter((cat) => cat.kind === kind)
          .map((cat, i) => (
            <View key={cat.id}>
              {i > 0 && <Divider inset={56} />}
              <PressableScale onPress={() => openCategory(cat.id)} haptic={false} scaleTo={0.98} accessibilityRole="button"
                style={[styles.row, { paddingVertical: 10, opacity: cat.archived ? 0.5 : 1 }]}>
                <IconBadge icon={cat.icon} color={cat.color} />
                <AppText variant="bold" style={{ flex: 1 }}>{cat.name}</AppText>
                {cat.archived && (
                  <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: c.cardAlt }}>
                    <AppText variant="tiny" color={c.muted}>Diarsipkan</AppText>
                  </View>
                )}
                <Icon name="chevron-right" color={c.subtle} />
              </PressableScale>
            </View>
          ))}
      </Card>
    </Screen>
  );
}
