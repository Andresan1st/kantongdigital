import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { AmountInput, Button, ChipRow, confirm, DateField, Field, Input, Loading, Segmented, styles } from '@/components/ui';
import { FormScreen } from '@/components/ui/Screen';
import type { SavingsGoal } from '@/domain/types';
import { useMutation } from '@/hooks/useMutation';
import { useQuery } from '@/hooks/useQuery';
import { deleteGoal, listGoals, saveGoal } from '@/repositories/savingsRepo';
import { useAppStore } from '@/store/useAppStore';
import { spacing } from '@/theme';

const ICONS = [
  { value: 'shield-check', label: 'Darurat' }, { value: 'airplane', label: 'Liburan' },
  { value: 'home-variant', label: 'Rumah' }, { value: 'car', label: 'Kendaraan' },
  { value: 'school', label: 'Pendidikan' }, { value: 'cellphone', label: 'Gadget' },
  { value: 'ring', label: 'Menikah' }, { value: 'star', label: 'Lainnya' },
].map((o) => ({ ...o, icon: o.value }));

export default function GoalScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, error } = useQuery(async (db) => ({ goal: (await listGoals(db)).find((g) => g.id === id) ?? null }), id ?? 'new');
  if (!data) return <FormScreen><Loading error={error} height={300} /></FormScreen>;
  return <GoalForm goal={data.goal} />;
}

function GoalForm({ goal }: { goal: SavingsGoal | null }) {
  const today = useAppStore((s) => s.today);
  const { run, busy } = useMutation();
  const [name, setName] = useState(goal?.name ?? '');
  const [targetAmount, setTargetAmount] = useState(goal?.targetAmount ?? 0);
  const [targetDate, setTargetDate] = useState<string | null>(goal?.targetDate ?? null);
  const [icon, setIcon] = useState(goal?.icon ?? 'shield-check');

  // See category/[id].tsx: never `goal!.x` inside handlers.
  const goalId = goal?.id ?? '';

  const save = async () => {
    if (await run((db) => saveGoal(db, { name, targetAmount, targetDate, icon }, goal?.id))) router.back();
  };
  const remove = () =>
    confirm('Hapus target?', 'Riwayat dan uangnya dipindahkan ke tabungan umum.', 'Hapus', async () => {
      if (await run((db) => deleteGoal(db, goalId))) router.back();
    });

  return (
    <FormScreen
      footer={
        <View style={[styles.row, { gap: spacing.sm }]}>
          {goal && <Button title="Hapus" variant="danger" icon="trash-can-outline" onPress={remove} style={{ flex: 1 }} />}
          <Button title="Simpan target" icon="check" onPress={save} disabled={busy} style={{ flex: 2 }} />
        </View>
      }>
      <Field label="Nama target">
        <Input value={name} onChangeText={setName} maxLength={40} placeholder="Contoh: Dana darurat" />
      </Field>
      <Field label="Nominal target">
        <AmountInput label="Nominal target" value={targetAmount} onChange={setTargetAmount} />
      </Field>
      <Field label="Ikon">
        <ChipRow value={icon} onChange={setIcon} options={ICONS} />
      </Field>
      <Field label="Tenggat">
        <Segmented<'none' | 'date'>
          value={targetDate ? 'date' : 'none'}
          onChange={(v) => setTargetDate(v === 'date' ? targetDate ?? today : null)}
          options={[{ value: 'none', label: 'Tanpa tenggat' }, { value: 'date', label: 'Pakai tanggal' }]}
        />
        {targetDate && <DateField value={targetDate} onChange={setTargetDate} />}
      </Field>
    </FormScreen>
  );
}
