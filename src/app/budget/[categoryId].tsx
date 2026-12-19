import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { dailyText, HeadlineCard, ON_HEADLINE, TransactionItem } from '@/components/domain';
import { AmountSheet, AppText, Button, Card, Divider, EmptyState, Loading, ProgressBar, SectionTitle } from '@/components/ui';
import { FormScreen } from '@/components/ui/Screen';
import { useMutation } from '@/hooks/useMutation';
import { useQuery } from '@/hooks/useQuery';
import { setAllocation } from '@/repositories/budgetRepo';
import { getCategory } from '@/repositories/categoryRepo';
import { loadMonth } from '@/services/financeService';
import { useAppStore } from '@/store/useAppStore';
import { spacing, useTheme } from '@/theme';
import { formatPeriod, periodOf } from '@/utils/date';
import { formatIDR } from '@/utils/money';

/** One category in one month: what is left and where the rest went. */
export default function CategoryBudget() {
  const c = useTheme();
  const today = useAppStore((s) => s.today);
  const params = useLocalSearchParams<{ categoryId: string; period?: string }>();
  const categoryId = params.categoryId;
  const period = params.period ?? periodOf(today);
  const { run, busy } = useMutation();
  const [editing, setEditing] = useState(false);
  const { data, error } = useQuery(
    async (db) => ({ month: await loadMonth(db, period, today), category: await getCategory(db, categoryId) }),
    `${categoryId}|${period}`,
  );

  if (!data) return <FormScreen><Loading error={error} /></FormScreen>;
  const row = data.month.categoryRows.find((r) => r.category.id === categoryId);
  const budget = row?.budget ?? 0;
  const used = row?.used ?? 0;
  const remaining = row?.remaining ?? 0;
  const daily = row?.daily;
  const list = data.month.transactions.filter((t) => t.type === 'expense' && t.categoryId === categoryId);

  return (
    // A new expense is dated today, so offer it only in the current month.
    <FormScreen footer={period === periodOf(today) && (
      <Button title="Catat pengeluaran" icon="plus"
        onPress={() => router.push({ pathname: '/transaction/new', params: { type: 'expense', categoryId } })} />
    )}>
      <Stack.Screen options={{ title: data.category?.name ?? 'Kategori' }} />
      <HeadlineCard
        label={`${budget === 0 ? 'Terpakai' : remaining < 0 ? 'Melebihi budget' : 'Sisa'} ${formatPeriod(period)}`}
        value={formatIDR(budget === 0 ? used : Math.abs(remaining))}
        note={budget > 0 ? `Terpakai ${formatIDR(used)} dari ${formatIDR(budget)}` : 'Belum ada budget untuk kategori ini'}>
        {budget > 0 && <ProgressBar percent={row?.percent ?? 0} color={ON_HEADLINE} track="rgba(255,255,255,0.25)" />}
        {daily && <AppText variant="bold" color={ON_HEADLINE} money>{dailyText(daily.left)}</AppText>}
      </HeadlineCard>
      {daily && (
        <AppText variant="small" color={c.muted} money>
          Jatah hari ini {formatIDR(daily.target)}, dari sisa budget dibagi sisa hari.
        </AppText>
      )}
      <Button title={budget > 0 ? 'Ubah budget' : 'Beri budget'} variant="soft" onPress={() => setEditing(true)} />

      <SectionTitle title="Pengeluaran" />
      <Card style={{ paddingVertical: spacing.sm, gap: 0 }}>
        {list.length === 0 && <EmptyState icon="receipt-text-outline" title="Belum ada pengeluaran" message={`Belum ada catatan untuk ${formatPeriod(period)}.`} />}
        {list.map((tx, i) => (
          <View key={tx.id}>
            {i > 0 && <Divider inset={56} />}
            <TransactionItem tx={tx} onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: tx.id } })} />
          </View>
        ))}
      </Card>

      {editing && (
        <AmountSheet
          title={`Budget ${data.category?.name ?? ''}`}
          text={`Untuk ${formatPeriod(period)}. Total budget ikut menyesuaikan.`}
          initial={budget}
          action="Simpan budget"
          busy={busy}
          onClose={() => setEditing(false)}
          onSave={async (amount) => {
            if (await run((db) => setAllocation(db, period, categoryId, amount))) setEditing(false);
          }}
        />
      )}
    </FormScreen>
  );
}
