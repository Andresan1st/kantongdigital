import { write, type Db } from '@/db/client';
import type { PaymentMethod } from '@/domain/types';

export interface Settings {
  onboarded: boolean;
  theme: 'system' | 'light' | 'dark';
  notificationsEnabled: boolean;
  categoryAlerts: boolean;
  categoryThresholds: number[];
  totalAlert: boolean;
  totalAlertPercent: number;
  dailySpendAlert: boolean;
  /** 0 means "use the computed daily target". */
  dailySpendLimit: number;
  dailyReminder: boolean;
  /** Asia/Jakarta time. */
  reminderHour: number;
  reminderMinute: number;
  /** Mask every amount on the home screen. */
  hideAmounts: boolean;
  /** Preselected for the next transaction. */
  lastPaymentMethod: PaymentMethod;
  /** The "start here" card was closed. */
  guideDismissed: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  onboarded: false,
  theme: 'system',
  notificationsEnabled: true,
  categoryAlerts: true,
  categoryThresholds: [50, 75, 90, 100],
  totalAlert: true,
  totalAlertPercent: 80,
  dailySpendAlert: true,
  dailySpendLimit: 0,
  dailyReminder: true,
  reminderHour: 20,
  reminderMinute: 0,
  hideAmounts: false,
  lastPaymentMethod: 'cash',
  guideDismissed: false,
};

export async function getSettings(db: Db): Promise<Settings> {
  const rows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM app_settings');
  const stored = Object.fromEntries(rows.map((r) => [r.key, JSON.parse(r.value)]));
  return { ...DEFAULT_SETTINGS, ...stored };
}

export const saveSettings = (db: Db, patch: Partial<Settings>) =>
  write(db, async () => {
    for (const [key, value] of Object.entries(patch)) {
      await db.runAsync(
        `INSERT INTO app_settings (key, value) VALUES (?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')`,
        [key, JSON.stringify(value)],
      );
    }
  });
