import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { BudgetRow, GuideCard, HeadlineCard, HeadlineStat, IconBadge, moneyText, ON_HEADLINE } from '@/components/domain';
import { SavingsBalanceSheet } from '@/components/domain/SavingsBalanceSheet';
import {
  AppText, Button, Card, Divider, Icon, IconButton, Loading, MonthSwitcher, PressableScale, SectionTitle, styles,
} from '@/components/ui';
import { Screen } from '@/components/ui/Screen';
import { useDb } from '@/hooks/useDb';
import { useMutation } from '@/hooks/useMutation';
import { useQuery } from '@/hooks/useQuery';
import { copyBudget } from '@/repositories/budgetRepo';
import { loadMonth, type MonthData } from '@/services/financeService';
import { useAppStore } from '@/store/useAppStore';
import { spacing, useTheme } from '@/theme';
import { formatPeriod, periodOf } from '@/utils/date';

export default function Home() {
  const today = useAppStore((s) => s.today);
  const [chosen, setChosen] = useState<string | null>(null);
  const period = chosen ?? periodOf(today);
  const { data, error } = useQuery((db) => loadMonth(db, period, today), `${period}|${today}`);

  const header = (
    <View style={[styles.row, { gap: spacing.sm }]}>
      <View style={{ flex: 1 }}>
        <MonthSwitcher period={period} onChange={(p) => setChosen(p === periodOf(today) ? null : p)} />
      </View>
      <IconButton icon="cog-outline" label="Pengaturan" onPress={() => router.push('/settings')} />
    </View>
  );
  return (
    <Screen header={header}>
      {data?.period === period ? <Month data={data} /> : <Loading error={error} />}
    </Screen>
  );
}

function Month({ data }: { data: MonthData }) {
  const c = useTheme();
  const db = useDb();
  const hidden = useAppStore((s) => s.settings.hideAmounts);
  const guideDismissed = useAppStore((s) => s.settings.guideDismissed);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const { run, busy } = useMutation();
  const [savingsOpen, setSavingsOpen] = useState(false);
  const { period, budget, previousBudget, summary, total, steps } = data;

  const money = (n: number) => moneyText(n, hidden);
  const openSetup = () => router.push({ pathname: '/budget/setup', params: { period } });
  const newTx = (type: string) => router.push({ pathname: '/transaction/new', params: { type } });

  const guide = [
    { title: 'Isi tabunganmu sekarang', text: 'Tulis jumlah yang sudah kamu punya.', action: 'Isi tabungan', done: steps.savings, onPress: () => setSavingsOpen(true) },
    { title: 'Catat pemasukan bulan ini', text: 'Misalnya gaji atau hasil usaha.', action: 'Catat pemasukan', done: steps.income, onPress: () => newTx('income') },
    { title: 'Buat budget', text: 'Tentukan batas untuk makan, bensin, tagihan, dan lainnya.', action: 'Buat budget', done: steps.budget, onPress: openSetup },
    { title: 'Catat pengeluaran pertama', text: 'Sisa budget langsung berkurang setelah disimpan.', action: 'Catat pengeluaran', done: steps.expense, onPress: () => newTx('expense') },
  ];

  return (
    <>
      <HeadlineCard
        label={budget ? (total.remaining < 0 ? 'Melebihi budget' : 'Sisa budget') : 'Keluar bulan ini'}
        value={money(budget ? Math.abs(total.remaining) : summary.expense)}
        note={budget ? `dari ${money(data.totalBudget)}` : undefined}
        right={
          <Pressable hitSlop={14} accessibilityRole="button" accessibilityLabel={hidden ? 'Tampilkan nominal' : 'Sembunyikan nominal'}
            onPress={() => updateSettings(db, { hideAmounts: !hidden })}>
            <Icon name={hidden ? 'eye-off-outline' : 'eye-outline'} size={22} color={ON_HEADLINE} />
          </Pressable>
        }>
        <View style={styles.row}>
          <HeadlineStat label="Masuk" value={money(summary.income)} />
          {budget && <HeadlineStat label="Keluar" value={money(summary.expense)} />}
        </View>
      </HeadlineCard>

      {!guideDismissed && guide.some((s) => !s.done) && (
        <GuideCard steps={guide} onClose={() => updateSettings(db, { guideDismissed: true })} />
      )}

      <SectionTitle title={budget ? 'Sisa per kategori' : 'Budget'} action={budget ? 'Atur' : undefined} onAction={openSetup} />
      {!budget && (
        <Card>
          <AppText color={c.muted}>Belum ada budget untuk {formatPeriod(period)}.</AppText>
          {previousBudget && (
            <Button title={`Pakai budget ${formatPeriod(previousBudget.period)}`} disabled={busy}
              onPress={() => run((d) => copyBudget(d, previousBudget.period, period))} />
          )}
          <Button title="Buat budget baru" variant="soft" onPress={openSetup} />
        </Card>
      )}
      {data.categoryRows.length > 0 && (
        <Card style={{ paddingVertical: spacing.xs, gap: 0 }}>
          {data.categoryRows.map((row, i) => (
            <View key={row.category.id}>
              {i > 0 && <Divider inset={52} />}
              <BudgetRow row={row} hidden={hidden}
                onPress={() => router.push({ pathname: '/budget/[categoryId]', params: { categoryId: row.category.id, period } })} />
            </View>
          ))}
        </Card>
      )}

      <Card style={{ paddingVertical: spacing.md }}>
        <PressableScale onPress={() => router.navigate('/savings')} haptic={false} scaleTo={0.98} accessibilityRole="button" style={styles.row}>
          <IconBadge icon="piggy-bank-outline" color={c.saving} size={40} />
          <AppText variant="bold" style={{ flex: 1 }}>Tabungan</AppText>
          <AppText variant="bold" money>{money(data.savingsBalance)}</AppText>
          <Icon name="chevron-right" color={c.muted} size={20} />
        </PressableScale>
      </Card>

      {savingsOpen && <SavingsBalanceSheet total={data.savingsBalance} onClose={() => setSavingsOpen(false)} />}
    </>
  );
}
