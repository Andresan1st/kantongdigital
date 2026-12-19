import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { PAYMENT_LABELS } from '@/components/domain';
import { FormScreen } from '@/components/ui/Screen';
import {
  AppText, Button, ChipRow, confirm, DateField, Field, Icon, IconButton, Input, Keypad, PressableScale, Segmented, styles,
} from '@/components/ui';
import { usedByCategory } from '@/domain/calculations';
import type { PaymentMethod, TransactionInput, TxType } from '@/domain/types';
import { validateTransaction } from '@/domain/validation';
import { useMutation } from '@/hooks/useMutation';
import { useQuery } from '@/hooks/useQuery';
import { getBudget } from '@/repositories/budgetRepo';
import { listCategories } from '@/repositories/categoryRepo';
import { listGoals } from '@/repositories/savingsRepo';
import { createTransaction, deleteTransaction, listTransactions, updateTransaction } from '@/repositories/transactionRepo';
import { radius, shadow, spacing, useTheme } from '@/theme';
import { periodOf } from '@/utils/date';
import { successHaptic, warningHaptic } from '@/utils/haptics';
import { formatDigits, formatIDR } from '@/utils/money';

const PAYMENT_ICONS: Record<PaymentMethod, string> = {
  cash: 'cash', transfer: 'bank-transfer', ewallet: 'cellphone-nfc', debit: 'credit-card-outline',
};

export function TransactionForm({ id, initial }: { id?: string; initial: TransactionInput }) {
  const c = useTheme();
  const { run, busy } = useMutation();
  const [form, setForm] = useState(initial);
  const [keypadOpen, setKeypadOpen] = useState(!id);
  const set = (patch: Partial<TransactionInput>) => setForm((f) => ({ ...f, ...patch }));
  const period = periodOf(form.date);

  const { data } = useQuery(
    async (db) => ({
      categories: await listCategories(db, { includeArchived: true }),
      goals: await listGoals(db),
      budget: await getBudget(db, period),
      expenses: await listTransactions(db, { period, type: 'expense' }),
    }),
    period,
  );

  // An archived category stays selectable on the transaction that already uses it.
  const categories = (data?.categories ?? []).filter(
    (cat) => cat.kind === form.type && (!cat.archived || cat.id === form.categoryId),
  );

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

  const footer = (
    <View style={[styles.row, { gap: spacing.sm }]}>
      {id && (
        <View style={[{ borderRadius: radius.lg, backgroundColor: c.dangerSoft }]}>
          <IconButton icon="trash-can-outline" label="Hapus transaksi" color={c.danger} onPress={remove} />
        </View>
      )}
      <Button title={id ? 'Simpan perubahan' : 'Simpan transaksi'} icon="check" onPress={submit} disabled={busy} style={{ flex: 1 }} />
    </View>
  );

  return (
    <FormScreen footer={footer}>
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
          { value: 'expense', label: 'Pengeluaran' },
          { value: 'income', label: 'Pemasukan' },
          { value: 'saving', label: 'Tabungan' },
        ]}
      />

      <Pressable
        onPress={() => setKeypadOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityLabel={`Nominal ${formatIDR(form.amount)}. Ketuk untuk ${keypadOpen ? 'menutup' : 'membuka'} keypad`}
        style={{ alignItems: 'center', paddingVertical: spacing.md, gap: 4 }}>
        <AppText variant="small" color={c.muted}>Nominal</AppText>
        <View style={[styles.row, { gap: 6, alignItems: 'flex-end' }]}>
          <AppText variant="title" color={c.subtle} style={{ marginBottom: 6 }}>{sign}Rp</AppText>
          <AppText variant="hero" color={form.amount ? tone : c.subtle} money numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 44, lineHeight: 54, maxWidth: '82%' }}>
            {form.amount ? formatDigits(form.amount) : '0'}
          </AppText>
        </View>
        <View style={[styles.row, { gap: 4 }]}>
          <Icon name={keypadOpen ? 'chevron-up' : 'pencil'} size={14} color={c.accentText} />
          <AppText variant="tiny" color={c.accentText}>{keypadOpen ? 'Tutup keypad' : 'Ubah nominal'}</AppText>
        </View>
      </Pressable>

      {keypadOpen && (
        <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(150)}>
          <Keypad value={form.amount} onChange={(amount) => set({ amount })} />
        </Animated.View>
      )}

      <Animated.View layout={LinearTransition} style={{ gap: spacing.lg + 2 }}>
        {form.type === 'saving' ? (
          <>
            <Field label="Jenis">
              <Segmented
                value={form.direction ?? 'deposit'}
                onChange={(direction) => set({ direction })}
                options={[{ value: 'deposit', label: 'Setor' }, { value: 'withdraw', label: 'Tarik' }]}
              />
            </Field>
            <Field label="Target tabungan">
              <ChipRow<string | null>
                value={form.goalId}
                onChange={(goalId) => set({ goalId })}
                options={[
                  { value: null, label: 'Tabungan umum', icon: 'piggy-bank-outline' },
                  ...(data?.goals ?? []).map((g) => ({ value: g.id, label: g.name, icon: g.icon })),
                ]}
              />
            </Field>
          </>
        ) : (
          <Field label="Kategori">
            <View style={[styles.wrap, { rowGap: spacing.md, columnGap: 0 }]}>
              {categories.map((cat) => {
                const selected = cat.id === form.categoryId;
                return (
                  <PressableScale
                    key={cat.id}
                    onPress={() => {
                      set({ categoryId: cat.id });
                      setKeypadOpen(false);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={cat.name}
                    accessibilityState={{ selected }}
                    scaleTo={0.92}
                    style={{ width: '25%', alignItems: 'center', gap: 6 }}>
                    <View
                      style={[
                        {
                          width: 56, height: 56, borderRadius: 20, alignItems: 'center', justifyContent: 'center',
                          backgroundColor: selected ? cat.color : `${cat.color}${c.dark ? '33' : '1A'}`,
                        },
                        selected && shadow(c),
                      ]}>
                      <Icon name={cat.icon} color={selected ? '#FFFFFF' : cat.color} size={26} />
                    </View>
                    <AppText variant="tiny" numberOfLines={2} color={selected ? c.text : c.muted}
                      style={{ textAlign: 'center', fontWeight: selected ? '700' : '500', paddingHorizontal: 2 }}>
                      {cat.name}
                    </AppText>
                  </PressableScale>
                );
              })}
            </View>
          </Field>
        )}

        {form.type === 'expense' && form.categoryId && allocation > 0 && (
          <View style={[styles.row, { backgroundColor: overBudget ? c.dangerSoft : c.soft, padding: spacing.md, borderRadius: radius.md + 2 }]}>
            <Icon name={overBudget ? 'alert-circle' : 'wallet-outline'} color={overBudget ? c.danger : c.softText} />
            <AppText style={{ flex: 1 }} color={overBudget ? c.danger : c.text}>
              {overBudget
                ? `Melebihi budget kategori sebesar ${formatIDR(-remainingAfter)}.`
                : `Sisa budget setelah transaksi: ${formatIDR(remainingAfter)}`}
            </AppText>
          </View>
        )}

        <Field label="Tanggal">
          <DateField value={form.date} onChange={(date) => set({ date })} />
        </Field>

        <Field label="Metode pembayaran">
          <ChipRow<PaymentMethod>
            value={form.paymentMethod}
            onChange={(paymentMethod) => set({ paymentMethod })}
            options={(Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map((value) => ({ value, label: PAYMENT_LABELS[value], icon: PAYMENT_ICONS[value] }))}
          />
        </Field>

        <Field label="Catatan">
          <Input
            icon="text"
            value={form.description}
            onChangeText={(description) => set({ description })}
            onFocus={() => setKeypadOpen(false)}
            placeholder="Contoh: Makan siang"
            maxLength={100}
            returnKeyType="done"
          />
        </Field>
      </Animated.View>
    </FormScreen>
  );
}
