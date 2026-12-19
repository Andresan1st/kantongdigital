import { useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInRight } from 'react-native-reanimated';
import { HeroCard } from '@/components/domain';
import { AmountInput, AppText, Button, Card, Field, Icon, styles } from '@/components/ui';
import { FormScreen } from '@/components/ui/Screen';
import { loadSampleData } from '@/db/sampleData';
import { suggestAllocations } from '@/domain/budgetSuggestion';
import { useDb } from '@/hooks/useDb';
import { useMutation } from '@/hooks/useMutation';
import { saveBudget } from '@/repositories/budgetRepo';
import { ensurePermission, setupNotifications } from '@/services/notificationService';
import { useAppStore } from '@/store/useAppStore';
import { spacing, useTheme } from '@/theme';
import { currentPeriod, formatPeriod } from '@/utils/date';

const SLIDES = [
  { icon: 'wallet', title: 'Rencanakan tiap bulan', text: 'Tentukan pemasukan, tabungan, dan budget per kategori di awal bulan.' },
  { icon: 'chart-donut', title: 'Catat, budget otomatis berkurang', text: 'Setiap pengeluaran langsung memperbarui sisa budget, dashboard, dan laporan.' },
  { icon: 'shield-lock', title: 'Privat di perangkatmu', text: 'Tanpa akun dan tanpa server. Data tersimpan lokal di HP ini.' },
];

export default function Onboarding() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const db = useDb();
  const updateSettings = useAppStore((s) => s.updateSettings);
  const { run, busy } = useMutation();
  const [step, setStep] = useState(0);
  const [income, setIncome] = useState(0);
  const [saving, setSaving] = useState(0);
  const [total, setTotal] = useState(0);

  const finish = async (task: () => Promise<unknown>) => {
    if (!(await run(task))) return;
    // Asking is best effort; the app works without notifications.
    try {
      await setupNotifications();
      await ensurePermission(true);
    } catch (e) {
      console.warn('Notification permission failed', e);
    }
    await updateSettings(db, { onboarded: true });
  };

  const start = () =>
    finish(async () => {
      if (total > 0 || income > 0 || saving > 0) {
        await saveBudget(db, currentPeriod(), {
          plannedIncome: income,
          plannedSaving: saving,
          totalBudget: total,
          allocations: suggestAllocations(total),
        });
      }
    });

  const slide = SLIDES[step];
  return (
    <View style={{ flex: 1, paddingTop: insets.top, backgroundColor: c.bg }}>
      <FormScreen>
        {slide ? (
          <Animated.View key={step} entering={FadeInRight.duration(350)} style={{ alignItems: 'center', gap: spacing.lg, paddingTop: 24 }}>
            <HeroCard colors={c.hero} style={{ alignSelf: 'stretch' }}>
              <View style={{ alignItems: 'center', paddingVertical: spacing.xxl, gap: spacing.md }}>
                <View style={{ width: 120, height: 120, borderRadius: 40, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={slide.icon} size={60} color="#FFFFFF" />
                </View>
                <AppText variant="tiny" color="rgba(255,255,255,0.75)">KANTONGDIGITAL</AppText>
              </View>
            </HeroCard>
            <AppText variant="title" style={{ textAlign: 'center', marginTop: spacing.md }}>{slide.title}</AppText>
            <AppText color={c.muted} style={{ textAlign: 'center', maxWidth: 320 }}>{slide.text}</AppText>
            <View style={[styles.row, { gap: 6 }]}>
              {SLIDES.map((s, i) => (
                <View key={s.icon} style={{ width: i === step ? 20 : 8, height: 8, borderRadius: 4, backgroundColor: i === step ? c.primary : c.border }} />
              ))}
            </View>
            <Button title="Lanjut" onPress={() => setStep(step + 1)} style={{ alignSelf: 'stretch' }} />
            <Button title="Lewati" variant="ghost" onPress={() => setStep(SLIDES.length)} style={{ alignSelf: 'stretch' }} />
          </Animated.View>
        ) : (
          <>
            <AppText variant="title">Budget {formatPeriod(currentPeriod())}</AppText>
            <AppText color={c.muted}>Isi rencana bulan ini. Pembagian per kategori disarankan otomatis dan bisa diubah kapan saja.</AppText>
            <Card>
            <Field label="Pemasukan bulanan">
              <AmountInput label="Pemasukan bulanan" value={income} onChange={setIncome} />
            </Field>
            <Field label="Ingin ditabung">
              <AmountInput label="Ingin ditabung" value={saving} onChange={setSaving} />
            </Field>
            <Field label="Budget pengeluaran">
              <AmountInput label="Budget pengeluaran" value={total} onChange={setTotal} />
            </Field>
            </Card>
            {income > saving && total !== income - saving && (
              <Button title="Pakai sisa pemasukan sebagai budget" variant="soft" onPress={() => setTotal(income - saving)} />
            )}
            <Button title="Mulai" icon="check" disabled={busy || total <= 0} onPress={start} />
            <Button title="Coba dengan data contoh" variant="soft" icon="flask-outline" disabled={busy} onPress={() => finish(() => loadSampleData(db))} />
            <Button title="Isi nanti" variant="soft" disabled={busy} onPress={() => finish(async () => {})} />
          </>
        )}
      </FormScreen>
    </View>
  );
}
