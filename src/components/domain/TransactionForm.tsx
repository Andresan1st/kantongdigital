import { router } from 'expo-router';
import { useState } from 'react';
import { Keyboard, Pressable, View } from 'react-native';
import { PAYMENT_LABELS } from '@/components/domain';
import { FormScreen } from '@/components/ui/Screen';
import {
  AppText, Button, Chip, ChipRow, confirm, DateField, Field, Icon, IconButton, Input, Keypad, PressableScale, Segmented, styles,
} from '@/components/ui';
import { usedByCategory } from '@/domain/calculations';
import type { PaymentMethod, TransactionInput, TxType } from '@/domain/types';
import { validateTransaction } from '@/domain/validation';
import { useDb } from '@/hooks/useDb';
import { useMutation } from '@/hooks/useMutation';
import { useQuery } from '@/hooks/useQuery';
import { getBudget } from '@/repositories/budgetRepo';
import { listCategories } from '@/repositories/categoryRepo';
import { listGoals } from '@/repositories/savingsRepo';
import { categoryCounts, createTransaction, deleteTransaction, listTransactions, updateTransaction } from '@/repositories/transactionRepo';
import { useAppStore } from '@/store/useAppStore';
import { radius, spacing, useTheme } from '@/theme';
import { addDaysTo, formatDate, periodOf } from '@/utils/date';
import { successHaptic, warningHaptic } from '@/utils/haptics';
import { formatDigits, formatIDR } from '@/utils/money';

const PAYMENT_ICONS: Record<PaymentMethod, string> = {
  cash: 'cash', transfer: 'bank-transfer', ewallet: 'cellphone-nfc', debit: 'credit-card-outline',
};

/** Two rows of four: the most used categories, then "Semua". */
const SHORT_LIST = 8;

export function TransactionForm({ id, initial }: { id?: string; initial: TransactionInput }) {
  const c = useTheme();
  const db = useDb();
  const today = useAppStore((s) => s.today);
  const lastPaymentMethod = useAppStore((s) => s.settings.lastPaymentMethod);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const { run, busy } = useMutation();
  const [form, setForm] = useState(initial);
  const [keypadOpen, setKeypadOpen] = useState(!id);
  const [showAll, setShowAll] = useState(false);
  const [panel, setPanel] = useState<'payment' | 'note' | null>(null);
  const set = (patch: Partial<TransactionInput>) => setForm((f) => ({ ...f, ...patch }));
  const period = periodOf(form.date);

  const { data } = useQuery(
    async (db) => ({
      counts: await categoryCounts(db, addDaysTo(today, -90)),
      categories: await listCategories(db, { includeArchived: true }),
      goals: await listGoals(db),
      budget: await getBudget(db, period),
      expenses: await listTransactions(db, { period, type: 'expense' }),
    }),
    period,
  );

  // An archived category stays selectable on the transaction that already uses it.
  const categories = (data?.categories ?? [])
    .filter((cat) => cat.kind === form.type && (!cat.archived || cat.id === form.categoryId))
    .sort((a, b) => (data?.counts[b.id] ?? 0) - (data?.counts[a.id] ?? 0));
  const collapsed = !showAll && categories.length > SHORT_LIST;
  const short = categories.slice(0, SHORT_LIST - 1);
  const chosen = categories.find((cat) => cat.id === form.categoryId);
  // A choice from the long list takes the last short slot, so it stays visible.
  const shown = !collapsed ? categories : !chosen || short.includes(chosen) ? short : [...short.slice(0, -1), chosen];

  const allocation = data?.budget?.allocations.find((a) => a.categoryId === form.categoryId)?.amount ?? 0;
  const spentByOthers = usedByCategory((data?.expenses ?? []).filter((t) => t.id !== id))[form.categoryId ?? ''] ?? 0;
  const remainingAfter = allocation - spentByOthers - form.amount;
  const overBudget = form.type === 'expense' && allocation > 0 && form.amount > 0 && remainingAfter < 0;

  const tone = form.type === 'income' ? c.positive : form.type === 'saving' ? c.saving : c.text;
  const sign = form.type === 'income' ? '+' : form.type === 'expense' ? '−' : '';

  const save = async () => {
    const ok = await run((db) => (id ? updateTransaction(db, id, form) : createTransaction(db, form)));
    if (ok) {
      successHaptic();
      if (!id && form.paymentMethod !== lastPaymentMethod) {
        updateSettings(db, { lastPaymentMethod: form.paymentMethod }).catch((e) => console.warn('Payment method not remembered', e));
      }
      router.back();
    }
  };

  const submit = () => {
    const error = validateTransaction(form);
    if (!error && overBudget) {
      warningHaptic();
      confirm(
        'Melebihi budget',
        `Kategori ini akan lebih ${formatIDR(-remainingAfter)} dari budget. Tetap simpan?`,
        'Tetap simpan',
        save,
        false,
      );
      return;
    }
    save(); // invalid input is reported by the repository
  };

  const remove = () =>
    confirm('Hapus transaksi?', 'Budget dan saldo akan dihitung ulang.', 'Hapus', async () => {
      if (await run((db) => deleteTransaction(db, id!))) router.back();
    });

  const missing = form.amount <= 0 ? 'Isi nominal' : form.type !== 'saving' && !form.categoryId ? 'Pilih kategori' : null;
  const dateLabel = form.date === today ? 'Hari ini' : form.date === addDaysTo(today, -1) ? 'Kemarin' : formatDate(form.date);

  const footer = (
    <>
      {keypadOpen && <Keypad value={form.amount} onChange={(amount) => set({ amount })} />}
      <View style={[styles.row, { gap: spacing.sm }]}>
        {id && <IconButton icon="trash-can-outline" label="Hapus transaksi" color={c.danger} onPress={remove} />}
        <Button title={missing ?? 'Simpan'} onPress={submit} disabled={busy || !!missing} style={{ flex: 1 }} />
      </View>
    </>
  );

  return (
    <FormScreen footer={footer}>
      {initial.adjustment ? (
        <AppText color={c.muted}>Penyesuaian saldo tabungan. Uang bulan ini tidak ikut berubah.</AppText>
      ) : (
        <Segmented<TxType>
          value={form.type}
          onChange={(type) =>
            set({
              type,
              categoryId: type === initial.type ? initial.categoryId : null,
              direction: type === 'saving' ? form.direction ?? 'deposit' : null,
            })
          }
          options={[
            { value: 'expense', label: 'Keluar' },
            { value: 'income', label: 'Masuk' },
            { value: 'saving', label: 'Tabungan' },
          ]}
        />
      )}

      <Pressable
        onPress={() => {
          Keyboard.dismiss();
          setKeypadOpen((o) => !o);
        }}
        accessibilityRole="button"
        accessibilityLabel={`Nominal ${formatIDR(form.amount)}. Ketuk untuk ${keypadOpen ? 'menutup' : 'membuka'} keypad`}
        style={{ alignItems: 'center' }}>
        <AppText variant="hero" color={form.amount ? tone : c.subtle} money numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 38, lineHeight: 46 }}>
          {sign}Rp{formatDigits(form.amount)}
        </AppText>
        {form.type === 'expense' && form.categoryId && allocation > 0 ? (
          <AppText variant="small" money color={overBudget ? c.danger : c.muted}>
            {overBudget ? `Melebihi budget ${formatIDR(-remainingAfter)}` : `Sisa budget setelah ini ${formatIDR(remainingAfter)}`}
          </AppText>
        ) : (
          <AppText variant="small" color={c.muted}>{keypadOpen ? 'Nominal' : 'Ketuk untuk mengubah'}</AppText>
        )}
      </Pressable>

      {form.type === 'saving' ? (
        <>
          <Segmented
            value={form.direction ?? 'deposit'}
            onChange={(direction) => set({ direction })}
            options={[{ value: 'deposit', label: 'Setor' }, { value: 'withdraw', label: 'Tarik' }]}
          />
          {(data?.goals.length ?? 0) > 0 && (
            <Field label="Untuk target">
              <ChipRow<string | null>
                value={form.goalId}
                onChange={(goalId) => set({ goalId })}
                options={[{ value: null, label: 'Tanpa target' }, ...(data?.goals ?? []).map((g) => ({ value: g.id, label: g.name, icon: g.icon }))]}
              />
            </Field>
          )}
        </>
      ) : (
        <View style={[styles.wrap, { rowGap: spacing.sm, columnGap: 0 }]}>
          {shown.map((cat) => (
            <CategoryTile key={cat.id} label={cat.name} icon={cat.icon} color={cat.color} selected={cat.id === form.categoryId}
              onPress={() => set({ categoryId: cat.id })} />
          ))}
          {collapsed && (
            <CategoryTile label="Semua" icon="dots-horizontal" color={c.muted} selected={false}
              onPress={() => {
                setShowAll(true);
                setKeypadOpen(false);
              }} />
          )}
        </View>
      )}

      <View style={styles.wrap}>
        <DateField value={form.date} onChange={(date) => set({ date })} chipLabel={dateLabel} />
        {!initial.adjustment && (
          <Chip label={PAYMENT_LABELS[form.paymentMethod]} icon={PAYMENT_ICONS[form.paymentMethod]} selected={panel === 'payment'}
            onPress={() => setPanel(panel === 'payment' ? null : 'payment')} />
        )}
        <Chip label={form.description || 'Catatan'} icon="text" selected={panel === 'note'}
          onPress={() => {
            setPanel(panel === 'note' ? null : 'note');
            setKeypadOpen(false);
          }} />
      </View>
      {panel === 'payment' && (
        <ChipRow<PaymentMethod>
          value={form.paymentMethod}
          onChange={(paymentMethod) => {
            set({ paymentMethod });
            setPanel(null);
          }}
          options={(Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map((value) => ({ value, label: PAYMENT_LABELS[value], icon: PAYMENT_ICONS[value] }))}
        />
      )}
      {panel === 'note' && (
        <Input
          autoFocus
          value={form.description}
          onChangeText={(description) => set({ description })}
          placeholder="Contoh: Makan siang"
          maxLength={100}
          returnKeyType="done"
          onSubmitEditing={() => setPanel(null)}
        />
      )}
    </FormScreen>
  );
}

function CategoryTile({ label, icon, color, selected, onPress }: {
  label: string; icon: string; color: string; selected: boolean; onPress: () => void;
}) {
  const c = useTheme();
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }}
      scaleTo={0.94} style={{ width: '25%', alignItems: 'center', gap: 4 }}>
      <View style={{
        width: 48, height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center',
        backgroundColor: selected ? color : `${color}${c.dark ? '33' : '1A'}`,
      }}>
        <Icon name={icon} color={selected ? '#FFFFFF' : color} size={24} />
      </View>
      <AppText variant="tiny" numberOfLines={2} color={selected ? c.text : c.muted}
        style={{ textAlign: 'center', fontWeight: selected ? '700' : '500', paddingHorizontal: 2 }}>
        {label}
      </AppText>
    </PressableScale>
  );
}
