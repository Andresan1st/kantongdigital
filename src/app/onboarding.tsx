import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Button, Icon, styles } from '@/components/ui';
import { loadSampleData } from '@/db/sampleData';
import { useDb } from '@/hooks/useDb';
import { useMutation } from '@/hooks/useMutation';
import { ensurePermission, setupNotifications } from '@/services/notificationService';
import { useAppStore } from '@/store/useAppStore';
import { spacing, useTheme } from '@/theme';

const POINTS = [
  { icon: 'piggy-bank-outline', text: 'Lihat tabunganmu sekarang berapa.' },
  { icon: 'wallet-outline', text: 'Buat budget bulanan untuk makan, bensin, tagihan, dan lainnya.' },
  { icon: 'pencil-outline', text: 'Catat pengeluaran, lalu lihat sisa budgetnya.' },
];

/** One page only: the guide on the home screen takes it from here. */
export default function Onboarding() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const db = useDb();
  const updateSettings = useAppStore((s) => s.updateSettings);
  const { run, busy } = useMutation();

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

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top + spacing.xxl, paddingBottom: insets.bottom + spacing.lg, paddingHorizontal: spacing.xl }}>
      <View style={{ flex: 1, justifyContent: 'center', gap: spacing.xl }}>
        <View style={{ gap: spacing.sm }}>
          <AppText variant="display">KantongDigital</AppText>
          <AppText color={c.muted}>Catat uang masuk, pengeluaran, dan tabungan. Tanpa akun, data tersimpan di HP ini.</AppText>
        </View>
        {POINTS.map((p) => (
          <View key={p.icon} style={styles.row}>
            <Icon name={p.icon} size={26} color={c.accentText} />
            <AppText style={{ flex: 1 }}>{p.text}</AppText>
          </View>
        ))}
      </View>
      <View style={{ gap: spacing.sm }}>
        <Button title="Mulai" disabled={busy} onPress={() => finish(async () => {})} />
        <Button title="Lihat dengan data contoh" variant="ghost" disabled={busy} onPress={() => finish(() => loadSampleData(db))} />
      </View>
    </View>
  );
}
