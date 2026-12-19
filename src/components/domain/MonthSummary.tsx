import { View } from 'react-native';
import { BarChart, DonutChart } from '@/components/charts';
import { AppText, Card, Divider, EmptyState, Loading, styles } from '@/components/ui';
import { insights, summarize, usedByCategory } from '@/domain/calculations';
import { dailySeries } from '@/domain/reports';
import { useQuery } from '@/hooks/useQuery';
import { getBudget } from '@/repositories/budgetRepo';
import { listCategories } from '@/repositories/categoryRepo';
import { listTransactions, monthlyTotals } from '@/repositories/transactionRepo';
import { useAppStore } from '@/store/useAppStore';
import { useTheme } from '@/theme';
import { addPeriods, daysInPeriod, formatPeriod, periodOf } from '@/utils/date';
import { formatIDR } from '@/utils/money';

function Line({ label, value, color, note }: { label: string; value: string; color?: string; note?: string }) {
  const c = useTheme();
  return (
    <View style={styles.rowBetween}>
      <View style={{ flex: 1 }}>
        <AppText color={c.muted}>{label}</AppText>
        {note && <AppText variant="small" color={c.muted} money>{note}</AppText>}
      </View>
      <AppText variant="bold" color={color} money>{value}</AppText>
    </View>
  );
}

/** Totals, charts and estimates for one month. */
export function MonthSummary({ period }: { period: string }) {
  const c = useTheme();
  const today = useAppStore((s) => s.today);
  const periods = [5, 4, 3, 2, 1, 0].map((n) => addPeriods(period, -n));
  const { data, error } = useQuery(
    async (db) => ({
      period,
      list: await listTransactions(db, { period }),
      months: await monthlyTotals(db, periods[0], period),
      categories: await listCategories(db, { kind: 'expense', includeArchived: true }),
      totalBudget: (await getBudget(db, period))?.totalBudget ?? 0,
    }),
    period,
  );
  if (data?.period !== period) return <Loading error={error} height={320} />;
  if (data.list.length === 0) {
    return <Card><EmptyState icon="chart-box-outline" title="Belum ada data" message={`Belum ada transaksi di ${formatPeriod(period)}.`} /></Card>;
  }

  const summary = summarize(data.list);
  const info = insights(data.list, { period, today, totalBudget: data.totalBudget });
  const find = (id: string) => data.categories.find((x) => x.id === id);
  const slices = Object.entries(usedByCategory(data.list))
    .map(([id, value]) => ({ key: id, value, label: find(id)?.name ?? 'Lainnya', color: find(id)?.color ?? c.muted }))
    .sort((a, b) => b.value - a.value);

  const allMonths = periods.map((p) => {
    const found = data.months.find((m) => m.period === p);
    return { period: p, income: found?.income ?? 0, expense: found?.expense ?? 0 };
  });
  // Months before the first recorded one are just empty space; keep at least two.
  const firstUsed = allMonths.findIndex((m) => m.income > 0 || m.expense > 0);
  const months = allMonths.slice(Math.min(firstUsed < 0 ? 4 : firstUsed, 4));
  const previous = allMonths[4].expense;
  const delta = summary.expense - previous;

  return (
    <>
      <Card>
        <Line label="Masuk" value={formatIDR(summary.income)} color={c.positive} />
        <Line label="Keluar" value={formatIDR(summary.expense)} />
        <Line label="Ditabung" value={formatIDR(summary.netSaving)} color={c.saving} />
        <Divider />
        <Line label="Sisa uang" note="Masuk dikurangi keluar dan ditabung" value={formatIDR(summary.cashLeft)} color={summary.cashLeft < 0 ? c.danger : undefined} />
      </Card>

      {summary.expense > 0 && (
        <>
          <Card>
            <AppText variant="heading">Pengeluaran per kategori</AppText>
            <DonutChart slices={slices} />
          </Card>
          <Card>
            <AppText variant="heading">Pengeluaran harian</AppText>
            <Line label="Rata-rata per hari" value={formatIDR(info.averagePerDay)} />
            {slices[0] && <Line label="Kategori terbesar" value={slices[0].label} />}
            {period === periodOf(today) && (
              <Line
                label="Perkiraan keluar sebulan"
                note={data.totalBudget > 0 ? (info.onTrack ? 'Masih di dalam budget' : `Melebihi budget ${formatIDR(-info.projectedBudgetLeft)}`) : undefined}
                value={formatIDR(info.projectedExpense)}
                color={data.totalBudget > 0 && !info.onTrack ? c.danger : undefined}
              />
            )}
            <BarChart
              series={[{ name: 'Keluar', color: c.warning }]}
              groups={dailySeries(data.list, `${period}-01`, `${period}-${daysInPeriod(period)}`).map((p) => ({ key: p.key, label: p.label, values: [p.value] }))}
            />
          </Card>
        </>
      )}

      <Card>
        <AppText variant="heading">Antarbulan</AppText>
        {previous > 0 && (
          <AppText color={c.muted} money>
            {delta === 0 ? 'Pengeluaran sama dengan bulan sebelumnya.' : `Pengeluaran ${formatIDR(Math.abs(delta))} ${delta > 0 ? 'lebih besar' : 'lebih kecil'} dari bulan sebelumnya.`}
          </AppText>
        )}
        <BarChart
          series={[{ name: 'Masuk', color: c.positive }, { name: 'Keluar', color: c.warning }]}
          groups={months.map((m) => ({ key: m.period, label: formatPeriod(m.period, 'MMM'), values: [m.income, m.expense] }))}
        />
      </Card>
    </>
  );
}
