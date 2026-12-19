import { useState } from 'react';
import { View } from 'react-native';
import { BarChart, DonutChart } from '@/components/charts';
import { SummaryStrip } from '@/components/domain';
import { AppText, Card, ChipRow, DateField, Divider, EmptyState, Skeleton, styles } from '@/components/ui';
import { Screen } from '@/components/ui/Screen';
import { summarize, usedByCategory } from '@/domain/calculations';
import { dailySeries, weeklySeries, type Point } from '@/domain/reports';
import { useQuery } from '@/hooks/useQuery';
import { listCategories } from '@/repositories/categoryRepo';
import { listTransactions, monthlyTotals } from '@/repositories/transactionRepo';
import { useAppStore } from '@/store/useAppStore';
import { useTheme } from '@/theme';
import { addPeriods, daysInPeriod, formatDate, formatPeriod, periodOf, weekRange } from '@/utils/date';
import { formatIDR } from '@/utils/money';

type Preset = 'week' | 'month' | 'lastMonth' | 'custom';

/** Longer ranges would draw too many bars; the weekly chart still covers them. */
const MAX_DAILY_POINTS = 93;

const monthRange = (period: string) => ({ from: `${period}-01`, to: `${period}-${daysInPeriod(period)}` });

export default function Reports() {
  const c = useTheme();
  const today = useAppStore((s) => s.today);
  const [preset, setPreset] = useState<Preset>('month');
  const [custom, setCustom] = useState({ from: `${periodOf(today)}-01`, to: today });

  const range =
    preset === 'week' ? weekRange(today)
    : preset === 'month' ? monthRange(periodOf(today))
    : preset === 'lastMonth' ? monthRange(addPeriods(periodOf(today), -1))
    : custom;
  const endPeriod = periodOf(range.to);
  const periods = [5, 4, 3, 2, 1, 0].map((n) => addPeriods(endPeriod, -n));

  const { data } = useQuery(
    async (db) => ({
      list: await listTransactions(db, range),
      months: await monthlyTotals(db, periods[0], endPeriod),
      categories: await listCategories(db, { kind: 'expense', includeArchived: true }),
    }),
    `${range.from}|${range.to}`,
  );

  const header = (
    <>
      <ChipRow<Preset>
        scroll
        value={preset}
        onChange={setPreset}
        options={[
          { value: 'week', label: 'Minggu ini' },
          { value: 'month', label: 'Bulan ini' },
          { value: 'lastMonth', label: 'Bulan sebelumnya' },
          { value: 'custom', label: 'Custom' },
        ]}
      />
      {preset === 'custom' && (
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <AppText variant="small" color={c.muted}>Dari</AppText>
            <DateField value={custom.from} onChange={(from) => setCustom((r) => ({ from, to: from > r.to ? from : r.to }))} />
          </View>
          <View style={{ flex: 1 }}>
            <AppText variant="small" color={c.muted}>Sampai</AppText>
            <DateField value={custom.to} onChange={(to) => setCustom((r) => ({ to, from: to < r.from ? to : r.from }))} />
          </View>
        </View>
      )}
    </>
  );

  const subtitle = `${formatDate(range.from)} – ${formatDate(range.to)}`;
  if (!data) return <Screen title="Laporan" subtitle={subtitle}>{header}<Skeleton height={220} /><Skeleton height={220} /></Screen>;

  const summary = summarize(data.list);
  const slices = Object.entries(usedByCategory(data.list))
    .map(([id, value]) => {
      const cat = data.categories.find((x) => x.id === id);
      return { key: id, value, label: cat?.name ?? 'Lainnya', color: cat?.color ?? c.muted };
    })
    .sort((a, b) => b.value - a.value);

  const daily = dailySeries(data.list, range.from, range.to);
  const asGroups = (points: Point[]) => points.map((p) => ({ key: p.key, label: p.label, values: [p.value] }));
  const allMonths = periods.map((period) => {
    const found = data.months.find((m) => m.period === period);
    return { period, income: found?.income ?? 0, expense: found?.expense ?? 0 };
  });
  // Months before the first recorded one are just empty space; keep at least two.
  const firstUsed = allMonths.findIndex((m) => m.income > 0 || m.expense > 0);
  const months = allMonths.slice(Math.min(firstUsed < 0 ? allMonths.length - 2 : firstUsed, allMonths.length - 2));
  const current = months[months.length - 1].expense;
  const previous = months[months.length - 2].expense;
  const delta = current - previous;
  const expenseSeries = [{ name: 'Pengeluaran', color: c.warning }];

  return (
    <Screen title="Laporan" subtitle={subtitle}>
      {header}
      <Card>
        <SummaryStrip
          items={[
            { label: 'Pemasukan', value: summary.income, color: c.positive, icon: 'arrow-bottom-left' },
            { label: 'Pengeluaran', value: summary.expense, color: c.danger, icon: 'arrow-top-right' },
            { label: 'Tabungan', value: summary.netSaving, color: c.saving, icon: 'piggy-bank-outline' },
          ]}
        />
        <Divider />
        <View style={styles.rowBetween}>
          <AppText variant="small" color={c.muted}>Arus kas periode ini</AppText>
          <AppText variant="bold" money color={summary.cashLeft < 0 ? c.danger : c.text}>{formatIDR(summary.cashLeft)}</AppText>
        </View>
      </Card>

      {data.list.length === 0 && (
        <Card>
          <EmptyState icon="chart-box-outline" title="Belum ada data" message="Tidak ada transaksi pada periode ini." />
        </Card>
      )}

      {summary.expense > 0 && (
        <>
          <Card>
            <AppText variant="heading">Per kategori</AppText>
            <DonutChart slices={slices} />
          </Card>
          <Card>
            <AppText variant="heading">Pengeluaran harian</AppText>
            {daily.length > MAX_DAILY_POINTS ? (
              <AppText color={c.muted}>Rentang terlalu panjang untuk grafik harian. Lihat grafik mingguan di bawah.</AppText>
            ) : (
              <BarChart groups={asGroups(daily)} series={expenseSeries} />
            )}
          </Card>
          <Card>
            <AppText variant="heading">Pengeluaran mingguan</AppText>
            <BarChart groups={asGroups(weeklySeries(data.list, range.from, range.to))} series={expenseSeries} />
          </Card>
        </>
      )}

      <Card>
        <AppText variant="heading">Pengeluaran bulanan</AppText>
        <AppText variant="small" color={delta > 0 ? c.danger : c.positive}>
          {formatPeriod(endPeriod)}: {delta === 0 ? 'sama dengan' : `${formatIDR(Math.abs(delta))} ${delta > 0 ? 'lebih besar dari' : 'lebih kecil dari'}`} bulan sebelumnya
        </AppText>
        <BarChart
          series={expenseSeries}
          groups={months.map((m) => ({ key: m.period, label: formatPeriod(m.period, 'MMM'), values: [m.expense] }))}
        />
      </Card>

      <Card>
        <AppText variant="heading">Pemasukan vs pengeluaran</AppText>
        <BarChart
          series={[{ name: 'Pemasukan', color: c.positive }, { name: 'Pengeluaran', color: c.warning }]}
          groups={months.map((m) => ({ key: m.period, label: formatPeriod(m.period, 'MMM'), values: [m.income, m.expense] }))}
        />
      </Card>
    </Screen>
  );
}
