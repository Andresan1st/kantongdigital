import { router } from 'expo-router';
import { useState } from 'react';
import { SectionList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SummaryStrip, TransactionItem } from '@/components/domain';
import { MonthSummary } from '@/components/domain/MonthSummary';
import {
  AppText, Button, Card, Chip, ChipRow, confirm, DateField, Divider, EmptyState, Field, Icon, Input,
  MonthSwitcher, PressableScale, Segmented, Sheet, Loading, styles,
} from '@/components/ui';
import { Screen, TAB_BAR_SPACE } from '@/components/ui/Screen';
import { summarize } from '@/domain/calculations';
import type { Transaction, TxType } from '@/domain/types';
import { useMutation } from '@/hooks/useMutation';
import { useQuery } from '@/hooks/useQuery';
import { listCategories } from '@/repositories/categoryRepo';
import { deleteTransaction, listTransactions } from '@/repositories/transactionRepo';
import { useFilterStore, type Filters } from '@/store/useFilterStore';
import { radius, shadow, spacing, useTheme } from '@/theme';
import { formatDate } from '@/utils/date';
import { formatIDR } from '@/utils/money';

export default function Transactions() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const filters = useFilterStore();
  const { set, reset } = filters;
  const { run } = useMutation();
  const [sheetOpen, setSheetOpen] = useState(false);
  const { view, dateMode, period, from, to, type, categoryId, search, sort } = filters;

  const { data, error } = useQuery(
    async (db) => ({
      categories: await listCategories(db, { includeArchived: true }),
      list: await listTransactions(db, {
        period: dateMode === 'month' ? period : undefined,
        from: dateMode === 'range' ? from : undefined,
        to: dateMode === 'range' ? to : undefined,
        type: type ?? undefined,
        categoryId: categoryId ?? undefined,
        search,
        sort,
      }),
    }),
    JSON.stringify([dateMode, period, from, to, type, categoryId, search, sort]),
  );

  const list = data?.list ?? [];
  const summary = summarize(list);
  const sections: { title: string; total: number; data: Transaction[] }[] = [];
  for (const tx of list) {
    let last = sections[sections.length - 1];
    if (last?.title !== tx.date) {
      last = { title: tx.date, total: 0, data: [] };
      sections.push(last);
    }
    last.data.push(tx);
    if (tx.type === 'expense') last.total += tx.amount;
  }

  const category = data?.categories.find((cat) => cat.id === categoryId);
  const periodLabel =
    dateMode === 'all' ? 'Semua waktu' : `${formatDate(from, 'd MMM')} – ${formatDate(to, 'd MMM yyyy')}`;
  const activeCount = (dateMode !== 'month' ? 1 : 0) + (categoryId ? 1 : 0) + (sort === 'oldest' ? 1 : 0);

  const remove = (tx: Transaction) =>
    confirm('Hapus transaksi?', tx.description || tx.categoryName || 'Tabungan', 'Hapus', () =>
      run((db) => deleteTransaction(db, tx.id)),
    );

  const top = (
    <>
      <AppText variant="title">Riwayat</AppText>
      <Segmented<Filters['view']>
        value={view}
        onChange={(v) => set({ view: v })}
        options={[{ value: 'list', label: 'Daftar' }, { value: 'summary', label: 'Ringkasan' }]}
      />
      {(view === 'summary' || dateMode === 'month') && <MonthSwitcher period={period} onChange={(p) => set({ period: p })} />}
    </>
  );
  if (view === 'summary') return <Screen header={top}><MonthSummary period={period} /></Screen>;

  const header = (
    <View style={{ gap: spacing.md, paddingBottom: spacing.sm }}>
      {top}
      <View style={[styles.row, { gap: spacing.sm }]}>
        <View style={{ flex: 1 }}>
          <Input icon="magnify" value={search} onChangeText={(v) => set({ search: v })} placeholder="Cari transaksi" returnKeyType="search" />
        </View>
        <PressableScale
          onPress={() => setSheetOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Filter"
          style={[{ width: 52, height: 52, borderRadius: radius.md + 2, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }, shadow(c)]}>
          <Icon name="tune-variant" size={22} color={c.onPrimary} />
          {activeCount > 0 && (
            <View style={{ position: 'absolute', top: -4, right: -4, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: c.warning, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: c.bg }}>
              <AppText variant="tiny" color="#FFF" style={{ fontWeight: '800' }}>{activeCount}</AppText>
            </View>
          )}
        </PressableScale>
      </View>
      <ChipRow<TxType | null>
        scroll
        value={type}
        onChange={(v) => set({ type: v, categoryId: null })}
        options={[
          { value: null, label: 'Semua' },
          { value: 'expense', label: 'Keluar' },
          { value: 'income', label: 'Masuk' },
          { value: 'saving', label: 'Tabungan' },
        ]}
      />
      {activeCount > 0 && <View style={styles.wrap}>
        {dateMode !== 'month' && <Chip label={periodLabel} icon="calendar-month" selected onPress={() => setSheetOpen(true)} onRemove={() => set({ dateMode: 'month' })} />}
        {category && <Chip label={category.name} icon={category.icon} selected onPress={() => setSheetOpen(true)} onRemove={() => set({ categoryId: null })} />}
        {sort === 'oldest' && <Chip label="Terlama" icon="sort-calendar-ascending" selected onPress={() => setSheetOpen(true)} onRemove={() => set({ sort: 'newest' })} />}
      </View>}
      <Card style={{ paddingVertical: spacing.md }}>
        <SummaryStrip
          items={[
            { label: 'Masuk', value: summary.income, color: c.positive, icon: 'arrow-bottom-left' },
            { label: 'Keluar', value: summary.expense, color: c.danger, icon: 'arrow-top-right' },
            { label: 'Ditabung', value: summary.netSaving, color: c.saving, icon: 'piggy-bank-outline' },
          ]}
        />
      </Card>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}>
      <SectionList
        contentContainerStyle={{ padding: spacing.lg, paddingTop: spacing.md, paddingBottom: TAB_BAR_SPACE + insets.bottom }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        sections={sections}
        keyExtractor={(tx) => tx.id}
        // An element (not a component) keeps the search box focused while typing.
        ListHeaderComponent={header}
        ListEmptyComponent={
          data ? (
            <Card>
              <EmptyState icon="text-box-search-outline" title="Tidak ada transaksi" message="Ubah filter atau catat transaksi baru." action="Reset filter" onAction={reset} />
            </Card>
          ) : (
            <Loading error={error} />
          )
        }
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) => (
          <View style={[styles.rowBetween, { marginTop: spacing.lg, marginBottom: spacing.sm, paddingHorizontal: 4 }]}>
            <AppText variant="small" color={c.muted} style={{ fontWeight: '700' }}>{formatDate(section.title, 'EEEE, d MMM yyyy')}</AppText>
            {section.total > 0 && <AppText variant="small" color={c.muted} money>−{formatIDR(section.total)}</AppText>}
          </View>
        )}
        renderItem={({ item, index, section }) => {
          const first = index === 0;
          const last = index === section.data.length - 1;
          return (
            <View
              style={{
                backgroundColor: c.card, paddingHorizontal: spacing.md + 2,
                borderTopLeftRadius: first ? radius.lg + 2 : 0, borderTopRightRadius: first ? radius.lg + 2 : 0,
                borderBottomLeftRadius: last ? radius.lg + 2 : 0, borderBottomRightRadius: last ? radius.lg + 2 : 0,
              }}>
              {!first && <Divider inset={56} />}
              <TransactionItem
                tx={item}
                showDate={false}
                onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: item.id } })}
                onLongPress={() => remove(item)}
              />
            </View>
          );
        }}
        ListFooterComponent={list.length > 0 ? (
          <AppText variant="tiny" color={c.muted} style={{ textAlign: 'center', marginTop: spacing.lg }}>Tahan transaksi untuk menghapus</AppText>
        ) : undefined}
      />

      <Sheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Filter transaksi"
        footer={
          <View style={[styles.row, { gap: spacing.sm }]}>
            <Button title="Reset" variant="soft" onPress={() => { reset(); setSheetOpen(false); }} style={{ flex: 1 }} />
            <Button title="Tampilkan" onPress={() => setSheetOpen(false)} style={{ flex: 2 }} />
          </View>
        }>
        <Field label="Periode">
          <Segmented<Filters['dateMode']>
            value={dateMode}
            onChange={(v) => set({ dateMode: v })}
            options={[{ value: 'month', label: 'Per bulan' }, { value: 'range', label: 'Rentang' }, { value: 'all', label: 'Semua' }]}
          />
          {dateMode === 'month' && <MonthSwitcher period={period} onChange={(p) => set({ period: p })} />}
          {dateMode === 'range' && (
            <View style={styles.row}>
              <View style={{ flex: 1, gap: 4 }}>
                <AppText variant="tiny" color={c.muted}>Dari</AppText>
                <DateField value={from} onChange={(v) => set({ from: v, to: v > to ? v : to })} />
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <AppText variant="tiny" color={c.muted}>Sampai</AppText>
                <DateField value={to} onChange={(v) => set({ to: v, from: v < from ? v : from })} />
              </View>
            </View>
          )}
        </Field>
        {type !== 'saving' && (
          <Field label="Kategori">
            <ChipRow<string | null>
              value={categoryId}
              onChange={(v) => set({ categoryId: v })}
              options={[
                { value: null, label: 'Semua' },
                ...(data?.categories ?? [])
                  .filter((cat) => !type || cat.kind === type)
                  .map((cat) => ({ value: cat.id, label: cat.name, icon: cat.icon })),
              ]}
            />
          </Field>
        )}
        <Field label="Urutan">
          <Segmented<Filters['sort']>
            value={sort}
            onChange={(v) => set({ sort: v })}
            options={[{ value: 'newest', label: 'Terbaru' }, { value: 'oldest', label: 'Terlama' }]}
          />
        </Field>
      </Sheet>
    </View>
  );
}
