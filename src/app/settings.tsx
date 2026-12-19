import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Switch, View } from 'react-native';
import { IconBadge } from '@/components/domain';
import { AmountInput, AppText, Button, Card, Chip, ChipRow, confirm, Divider, Field, Segmented, styles, TimeField } from '@/components/ui';
import { tapHaptic } from '@/utils/haptics';
import { FormScreen } from '@/components/ui/Screen';
import { loadSampleData, resetData } from '@/db/sampleData';
import { useDb } from '@/hooks/useDb';
import { useMutation } from '@/hooks/useMutation';
import type { Settings } from '@/repositories/settingsRepo';
import { ensurePermission, evaluateAlerts, setupNotifications, syncDailyReminder } from '@/services/notificationService';
import { useAppStore } from '@/store/useAppStore';
import { spacing, useTheme } from '@/theme';

export default function SettingsScreen() {
  const c = useTheme();
  const db = useDb();
  const { settings, updateSettings } = useAppStore();
  const { run, busy } = useMutation();
  const [granted, setGranted] = useState<boolean | null>(null);
  const save = (patch: Partial<Settings>) => updateSettings(db, patch);

  useEffect(() => {
    ensurePermission(false).then(setGranted, () => setGranted(false));
  }, []);

  const askPermission = async () => {
    await setupNotifications();
    const ok = await ensurePermission(true);
    setGranted(ok);
    if (!ok) return Linking.openSettings();
    await syncDailyReminder(settings);
    await evaluateAlerts(db);
  };

  const toggle = (label: string, value: boolean, onChange: (v: boolean) => void, icon = 'bell-outline', hint?: string) => (
    <View style={[styles.row, { paddingVertical: 4 }]}>
      <IconBadge icon={icon} color={value ? c.accentText : c.subtle} size={38} />
      <View style={{ flex: 1 }}>
        <AppText variant="bold">{label}</AppText>
        {hint && <AppText variant="small" color={c.muted}>{hint}</AppText>}
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={(v) => { tapHaptic(); onChange(v); }}
        trackColor={{ true: c.primary, false: c.border }}
        thumbColor="#FFFFFF"
      />
    </View>
  );

  return (
    <FormScreen>
      <Button title="Kelola kategori" variant="soft" icon="tag-outline" onPress={() => router.push('/categories')} />
      <Card>
        <AppText variant="heading">Pengingat</AppText>
        {granted === false && (
          <View style={{ gap: spacing.sm }}>
            <AppText color={c.warning}>Izin notifikasi belum diberikan.</AppText>
            <Button title="Izinkan notifikasi" variant="soft" icon="bell-ring" onPress={askPermission} />
          </View>
        )}
        {toggle('Aktifkan reminder', settings.notificationsEnabled, (v) => save({ notificationsEnabled: v }), 'bell-ring-outline', 'Notifikasi lokal di perangkat ini')}
        {settings.notificationsEnabled && (
          <>
            <Divider />
            {toggle('Peringatan budget kategori', settings.categoryAlerts, (v) => save({ categoryAlerts: v }), 'tag-outline', 'Saat pemakaian mencapai batas')}
            {settings.categoryAlerts && (
              <View style={styles.wrap}>
                {[50, 75, 90, 100].map((t) => (
                  <Chip
                    key={t}
                    label={t === 100 ? 'Habis' : `${t}%`}
                    selected={settings.categoryThresholds.includes(t)}
                    onPress={() =>
                      save({
                        categoryThresholds: settings.categoryThresholds.includes(t)
                          ? settings.categoryThresholds.filter((x) => x !== t)
                          : [...settings.categoryThresholds, t].sort((a, b) => a - b),
                      })
                    }
                  />
                ))}
              </View>
            )}
            <Divider />
            {toggle('Peringatan total budget', settings.totalAlert, (v) => save({ totalAlert: v }), 'wallet-outline')}
            {settings.totalAlert && (
              <ChipRow
                value={settings.totalAlertPercent}
                onChange={(v) => save({ totalAlertPercent: v })}
                options={[70, 80, 90, 100].map((value) => ({ value, label: `${value}%` }))}
              />
            )}
            <Divider />
            {toggle('Peringatan pengeluaran harian', settings.dailySpendAlert, (v) => save({ dailySpendAlert: v }), 'calendar-today')}
            {settings.dailySpendAlert && (
              <Field label="Batas harian (kosongkan untuk memakai target harian otomatis)">
                <AmountInput label="Batas harian" value={settings.dailySpendLimit} onChange={(v) => save({ dailySpendLimit: v })} />
              </Field>
            )}
            <Divider />
            {toggle('Ingatkan mencatat tiap hari', settings.dailyReminder, (v) => save({ dailyReminder: v }), 'clock-outline')}
            {settings.dailyReminder && (
              <TimeField
                hour={settings.reminderHour}
                minute={settings.reminderMinute}
                onChange={(reminderHour, reminderMinute) => save({ reminderHour, reminderMinute })}
              />
            )}
          </>
        )}
      </Card>

      <Card>
        <AppText variant="heading">Tampilan</AppText>
        {toggle('Sembunyikan saldo di Beranda', settings.hideAmounts, (v) => save({ hideAmounts: v }), 'eye-off-outline')}
        <Segmented<Settings['theme']>
          value={settings.theme}
          onChange={(theme) => save({ theme })}
          options={[{ value: 'system', label: 'Sistem' }, { value: 'light', label: 'Terang' }, { value: 'dark', label: 'Gelap' }]}
        />
      </Card>

      <Card>
        <AppText variant="heading">Data</AppText>
        <View style={[styles.row, { backgroundColor: c.soft, padding: spacing.md, borderRadius: 14 }]}>
          <IconBadge icon="shield-lock-outline" color={c.softText} size={34} />
          <AppText variant="small" style={{ flex: 1 }}>Semua data hanya tersimpan di perangkat ini. Tanpa akun, tanpa server.</AppText>
        </View>
        <Button
          title="Muat data contoh"
          variant="soft"
          icon="database-import"
          disabled={busy}
          onPress={() =>
            confirm('Muat data contoh?', 'Semua transaksi, budget, target, dan kategori buatanmu akan diganti.', 'Ganti data', () =>
              run((d) => loadSampleData(d)),
            )
          }
        />
        <Button
          title="Hapus semua data"
          variant="danger"
          icon="delete-alert"
          disabled={busy}
          onPress={() =>
            confirm('Hapus semua data?', 'Tindakan ini tidak bisa dibatalkan.', 'Lanjutkan', () =>
              confirm('Yakin?', 'Seluruh history akan hilang permanen.', 'Hapus', async () => {
                if (await run((d) => resetData(d))) await save({ guideDismissed: false });
              }),
            )
          }
        />
      </Card>
    </FormScreen>
  );
}
