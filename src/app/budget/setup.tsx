import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { IconBadge } from '@/components/domain';
import { AmountInput, AppText, Button, Card, confirm, Divider, Field, Skeleton, styles } from '@/components/ui';
import { FormScreen } from '@/components/ui/Screen';
import type { BudgetInput, Category, MonthlyBudget } from '@/domain/types';
import { useMutation } from '@/hooks/useMutation';
import { useQuery } from '@/hooks/useQuery';
import { getBudget, getPreviousBudget, saveBudget } from '@/repositories/budgetRepo';
import { listCategories } from '@/repositories/categoryRepo';
import { spacing, useTheme } from '@/theme';
import { currentPeriod, formatPeriod } from '@/utils/date';
import { formatIDR } from '@/utils/money';

export default function BudgetSetup() {
  const params = useLocalSearchParams<{ period?: string }>();
  const period = params.period ?? currentPeriod();
  const { data } = useQuery(
    async (db) => ({
      budget: await getBudget(db, period),
      previous: await getPreviousBudget(db, period),
      categories: await listCategories(db, { kind: 'expense', includeArchived: true }),
    }),
    period,
  );
  if (!data) return <FormScreen><Skeleton height={300} /></FormScreen>;
  return <SetupForm period={period} {...data} />;
}

function SetupForm({ period, budget, previous, categories }: {
  period: string; budget: MonthlyBudget | null; previous: MonthlyBudget | null; categories: Category[];
}) {
  const c = useTheme();
  const { run, busy } = useMutation();
  const toForm = (source: MonthlyBudget | null) => ({
    plannedIncome: source?.plannedIncome ?? 0,
    plannedSaving: source?.plannedSaving ?? 0,
    totalBudget: source?.totalBudget ?? 0,
    amounts: Object.fromEntries((source?.allocations ?? []).map((a) => [a.categoryId, a.amount])) as Record<string, number>,
  });
  const [form, setForm] = useState(() => toForm(budget));
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  const visible = categories.filter((cat) => !cat.archived || form.amounts[cat.id] > 0);
  const allocated = Object.values(form.amounts).reduce((sum, n) => sum + n, 0);
  const unplanned = form.plannedIncome - form.plannedSaving - form.totalBudget;

  const save = async () => {
    const input: BudgetInput = {
      plannedIncome: form.plannedIncome,
      plannedSaving: form.plannedSaving,
      totalBudget: form.totalBudget,
      allocations: Object.entries(form.amounts).map(([categoryId, amount]) => ({ categoryId, amount })),
    };
    if (await run((db) => saveBudget(db, period, input))) router.back();
  };

  const submit = () => {
    if (allocated > form.totalBudget) {
      confirm(
        'Alokasi melebihi total budget',
        `Kelebihan ${formatIDR(allocated - form.totalBudget)}. Tetap simpan?`,
        'Tetap simpan',
        save,
        false,
      );
    } else save();
  };

  return (
    <FormScreen footer={<Button title="Simpan budget" icon="check" onPress={submit} disabled={busy} />}>
      <AppText variant="title">{formatPeriod(period)}</AppText>
      {previous && (
        <Button title={`Salin dari ${formatPeriod(previous.period)}`} variant="soft" icon="content-copy" onPress={() => setForm(toForm(previous))} />
      )}
      <Card>
        <Field label="Rencana pemasukan">
          <AmountInput label="Rencana pemasukan" value={form.plannedIncome} onChange={(plannedIncome) => set({ plannedIncome })} />
        </Field>
        <Field label="Target ditabung bulan ini">
          <AmountInput label="Target tabungan" value={form.plannedSaving} onChange={(plannedSaving) => set({ plannedSaving })} />
        </Field>
        <Field label="Total budget pengeluaran">
          <AmountInput label="Total budget" value={form.totalBudget} onChange={(totalBudget) => set({ totalBudget })} />
        </Field>
        {form.plannedIncome > 0 && (
          <AppText variant="small" color={unplanned < 0 ? c.danger : c.muted}>
            {unplanned < 0
              ? `Tabungan + budget melebihi pemasukan sebesar ${formatIDR(-unplanned)}.`
              : `Di luar tabungan dan budget: ${formatIDR(unplanned)}.`}
          </AppText>
        )}
      </Card>

      <Card>
        <AppText variant="heading">Budget per kategori</AppText>
        {visible.map((cat, i) => (
          <View key={cat.id} style={{ gap: spacing.md }}>
            {i > 0 && <Divider />}
            <View style={styles.row}>
              <IconBadge icon={cat.icon} color={cat.color} />
              <AppText variant="bold" style={{ flex: 1 }} numberOfLines={2}>{cat.name}</AppText>
              <View style={{ width: 150 }}>
                <AmountInput
                  label={`Budget ${cat.name}`}
                  value={form.amounts[cat.id] ?? 0}
                  onChange={(n) => set({ amounts: { ...form.amounts, [cat.id]: n } })}
                />
              </View>
            </View>
          </View>
        ))}
        <AppText variant="small" money color={allocated > form.totalBudget ? c.danger : c.muted}>
          Total alokasi {formatIDR(allocated)} dari {formatIDR(form.totalBudget)}
        </AppText>
        <Button title="Samakan total budget dengan alokasi" variant="soft" small onPress={() => set({ totalBudget: allocated })} />
      </Card>
    </FormScreen>
  );
}
