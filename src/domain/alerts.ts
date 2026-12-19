import type { Settings } from '@/repositories/settingsRepo';
import { formatIDR } from '@/utils/money';
import { crossedThresholds, insights, summarize, usedByCategory } from './calculations';
import type { Allocation, TxLike } from './types';

export interface Alert {
  key: string;
  title: string;
  body: string;
  /** Lower thresholds to mark as sent so they never fire afterwards. */
  alsoMark: string[];
}

export function pendingAlerts(ctx: {
  period: string;
  today: string;
  totalBudget: number;
  settings: Settings;
  categories: { id: string; name: string }[];
  allocations: Allocation[];
  transactions: TxLike[];
}): Alert[] {
  const { period, today, totalBudget, settings, transactions } = ctx;
  const alerts: Alert[] = [];
  const used = usedByCategory(transactions);

  if (settings.categoryAlerts) {
    for (const a of ctx.allocations) {
      const name = ctx.categories.find((c) => c.id === a.categoryId)?.name;
      if (!name || a.amount <= 0) continue;
      const crossed = crossedThresholds(((used[a.categoryId] ?? 0) / a.amount) * 100, settings.categoryThresholds);
      const top = crossed.pop();
      if (top === undefined) continue;
      const key = (t: number) => `cat:${a.categoryId}:${period}:${t}`;
      alerts.push({
        key: key(top),
        title: `Budget ${name}`,
        body: top >= 100 ? `Budget ${name} sudah habis.` : `Budget ${name} sudah digunakan ${top}%.`,
        alsoMark: crossed.map(key),
      });
    }
  }

  const { expense } = summarize(transactions);
  if (settings.totalAlert && totalBudget > 0 && (expense / totalBudget) * 100 >= settings.totalAlertPercent) {
    alerts.push({
      key: `total:${period}:${settings.totalAlertPercent}`,
      title: 'Budget bulanan',
      body: `Pengeluaran bulan ini sudah mencapai ${settings.totalAlertPercent}% dari total budget.`,
      alsoMark: [],
    });
  }

  if (settings.dailySpendAlert) {
    const info = insights(transactions, { period, today, totalBudget });
    const limit = settings.dailySpendLimit || info.dailyTarget;
    if (limit > 0 && info.todaySpend >= limit) {
      alerts.push({
        key: `daily:${today}`,
        title: 'Pengeluaran hari ini',
        body: `Pengeluaran hari ini sudah mencapai ${formatIDR(info.todaySpend)}.`,
        alsoMark: [],
      });
    }
  }
  return alerts;
}
