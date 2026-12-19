import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { IconBadge } from '@/components/domain';
import { AmountInput, AppText, Button, Card, Field, Loading, styles } from '@/components/ui';
import { FormScreen } from '@/components/ui/Screen';
import { suggestAllocations } from '@/domain/budgetSuggestion';
import type { BudgetInput, Category, MonthlyBudget } from '@/domain/types';
import { useMutation } from '@/hooks/useMutation';
import { useQuery } from '@/hooks/useQuery';
import { getBudget, getPreviousBudget, saveBudget } from '@/repositories/budgetRepo';
import { listCategories } from '@/repositories/categoryRepo';
import { monthlyTotals } from '@/repositories/transactionRepo';
import { spacing, useTheme } from '@/theme';
import { currentPeriod, formatPeriod } from '@/utils/date';
import { formatIDR } from '@/utils/money';

export default function BudgetSetup() {
  const params = useLocalSearchParams<{ period?: string }>();
  const period = params.period ?? currentPeriod();
  const { data, error } = useQuery(
    async (db) => ({
      budget: await getBudget(db, period),
      previous: await getPreviousBudget(db, period),
      recordedIncome: (await monthlyTotals(db, period, period))[0]?.income ?? 0,
      categories: await listCategories(db, { kind: 'expense', includeArchived: true }),
    }),
    period,
  );
  if (!data) return <FormScreen><Loading error={error} height={300} /></FormScreen>;
  return <SetupForm period={period} {...data} />;
}

function SetupForm({ period, budget, previous, recordedIncome, categories }: {
  period: string; budget: MonthlyBudget | null; previous: MonthlyBudget | null; recordedIncome: number; categories: Category[];
}) {
  const c = useTheme();
  const { run, busy } = useMutation();
  const toForm = (source: MonthlyBudget | null) => ({
    plannedIncome: source?.plannedIncome ?? recordedIncome,
    plannedSaving: source?.plannedSaving ?? 0,
    amounts: Object.fromEntries((source?.allocations ?? []).map((a) => [a.categoryId, a.amount])) as Record<string, number>,
  });
  const [form, setForm] = useState(() => toForm(budget));
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  const visible = categories.filter((cat) => !cat.archived || form.amounts[cat.id] > 0);
  const allocated = Object.values(form.amounts).reduce((sum, n) => sum + n, 0);
  const unplanned = form.plannedIncome - form.plannedSaving - allocated;
  const oldTotal = budget?.totalBudget ?? 0;
  const oldAllocated = budget?.allocations.reduce((sum, a) => sum + a.amount, 0) ?? 0;
  const spendable = form.plannedIncome - form.plannedSaving;

  const suggest = () =>
    set({
      amounts: Object.fromEntries(
        suggestAllocations(spendable)
          .filter((a) => visible.some((cat) => cat.id === a.categoryId))
          .map((a) => [a.categoryId, a.amount]),
      ),
    });

  const save = async () => {
    const input: BudgetInput = {
      plannedIncome: form.plannedIncome,
      plannedSaving: form.plannedSaving,
      totalBudget: allocated,
      allocations: Object.entries(form.amounts).map(([categoryId, amount]) => ({ categoryId, amount })),
    };
    if (await run((db) => saveBudget(db, period, input))) router.back();
  };

  const footer = (
    <>
      <View style={styles.rowBetween}>
        <View style={{ flex: 1 }}>
          <AppText variant="small" color={c.muted}>Total budget</AppText>
          <AppText variant="heading" money>{formatIDR(allocated)}</AppText>
        </View>
        {form.plannedIncome > 0 && (
          <View style={{ alignItems: 'flex-end' }}>
            <AppText variant="small" color={unplanned < 0 ? c.danger : c.muted}>{unplanned < 0 ? 'Melebihi pemasukan' : 'Belum dibagi'}</AppText>
            <AppText variant="heading" money color={unplanned < 0 ? c.danger : undefined}>{formatIDR(Math.abs(unplanned))}</AppText>
          </View>
        )}
      </View>
      <Button title={allocated > 0 ? 'Simpan budget' : 'Isi minimal satu kategori'} onPress={save} disabled={busy || allocated === 0} />
    </>
  );

  return (
    <FormScreen footer={footer}>
      <AppText variant="title">{formatPeriod(period)}</AppText>
      {!budget && previous && (
        <Button title={`Salin dari ${formatPeriod(previous.period)}`} variant="soft" icon="content-copy" onPress={() => setForm(toForm(previous))} />
      )}
      {oldTotal !== oldAllocated && (
        <AppText color={c.warning} money>
          Total sebelumnya {formatIDR(oldTotal)}. Setelah disimpan, total mengikuti jumlah kategori di bawah.
        </AppText>
      )}

      <Card>
        <Field label="Pemasukan sebulan (opsional)">
          <AmountInput label="Pemasukan sebulan" value={form.plannedIncome} onChange={(plannedIncome) => set({ plannedIncome })} />
        </Field>
        <Field label="Mau ditabung (opsional)">
          <AmountInput label="Mau ditabung" value={form.plannedSaving} onChange={(plannedSaving) => set({ plannedSaving })} />
        </Field>
        <AppText variant="small" color={c.muted}>Ini hanya rencana. Uang yang benar-benar masuk tetap dicatat lewat tombol Catat.</AppText>
      </Card>

      <Card>
        <AppText variant="heading">Batas per kategori</AppText>
        {allocated === 0 && spendable > 0 && (
          <Button title={`Bagi otomatis ${formatIDR(spendable)}`} variant="soft" small onPress={suggest} />
        )}
        {visible.map((cat) => (
          <View key={cat.id} style={[styles.row, { gap: spacing.sm }]}>
            <IconBadge icon={cat.icon} color={cat.color} size={34} />
            <AppText variant="bold" style={{ flex: 1 }} numberOfLines={2}>{cat.name}</AppText>
            <View style={{ width: 144 }}>
              <AmountInput
                label={`Budget ${cat.name}`}
                value={form.amounts[cat.id] ?? 0}
                onChange={(n) => set({ amounts: { ...form.amounts, [cat.id]: n } })}
              />
            </View>
          </View>
        ))}
        <Button title="Tambah kategori" variant="ghost" small icon="plus"
          onPress={() => router.push({ pathname: '/category/[id]', params: { id: 'new', kind: 'expense' } })} />
      </Card>
    </FormScreen>
  );
}
