import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { Db } from '@/db/client';
import { pendingAlerts } from '@/domain/alerts';
import { getBudget } from '@/repositories/budgetRepo';
import { listCategories } from '@/repositories/categoryRepo';
import { claimNotification } from '@/repositories/notificationLogRepo';
import { getSettings, type Settings } from '@/repositories/settingsRepo';
import { listTransactions } from '@/repositories/transactionRepo';
import { jakartaToday, JAKARTA_OFFSET_MINUTES, periodOf } from '@/utils/date';

const CHANNEL = 'budget';
const REMINDER_ID = 'daily-reminder';

export async function setupNotifications() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    // A rejected channel must not stop reminders: Android then uses the
    // default channel. (Seen in Expo Go on an Android emulator.)
    try {
      await Notifications.setNotificationChannelAsync(CHANNEL, {
        name: 'Pengingat budget',
        // Re-exported through `export *`, which the lint resolver cannot follow.
        // eslint-disable-next-line import/namespace
        importance: Notifications.AndroidImportance.HIGH,
      });
    } catch (e) {
      console.warn('Notification channel not created', e);
    }
  }
}

export async function ensurePermission(ask: boolean): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!ask || !current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

/** Sends alerts for conditions not yet notified. Only the current month. */
export async function evaluateAlerts(db: Db) {
  const settings = await getSettings(db);
  if (!settings.notificationsEnabled || !(await ensurePermission(false))) return;
  const today = jakartaToday();
  const period = periodOf(today);
  const budget = await getBudget(db, period);
  const alerts = pendingAlerts({
    period,
    today,
    settings,
    totalBudget: budget?.totalBudget ?? 0,
    allocations: budget?.allocations ?? [],
    categories: await listCategories(db, { includeArchived: true }),
    transactions: await listTransactions(db, { period }),
  });
  for (const alert of alerts) {
    for (const key of alert.alsoMark) await claimNotification(db, key, alert.title, alert.body);
    if (!(await claimNotification(db, alert.key, alert.title, alert.body))) continue;
    await Notifications.scheduleNotificationAsync({
      content: { title: alert.title, body: alert.body },
      trigger: Platform.OS === 'android' ? { channelId: CHANNEL } : null,
    });
  }
}

/** (Re)schedules the daily "record your spending" reminder. */
export async function syncDailyReminder(settings: Settings, now: Date = new Date()) {
  await Notifications.cancelScheduledNotificationAsync(REMINDER_ID);
  if (!settings.notificationsEnabled || !settings.dailyReminder) return;
  if (!(await ensurePermission(false))) return;
  // The setting is Jakarta time; the trigger fires in device local time.
  const minutes =
    (settings.reminderHour * 60 + settings.reminderMinute - JAKARTA_OFFSET_MINUTES - now.getTimezoneOffset() + 2880) % 1440;
  await Notifications.scheduleNotificationAsync({
    identifier: REMINDER_ID,
    content: {
      title: 'Catat pengeluaran hari ini',
      body: 'Luangkan satu menit agar budget kamu tetap akurat.',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: Math.floor(minutes / 60),
      minute: minutes % 60,
      channelId: CHANNEL,
    },
  });
}
