import { daysElapsed, daysInPeriod, daysLeft } from '@/utils/date';
import type { TxLike } from './types';

export const WARNING_PERCENT = 75;

export function summarize(list: TxLike[]) {
  let income = 0;
  let expense = 0;
  let deposit = 0;
  let withdraw = 0;
  for (const t of list) {
    if (t.adjustment) continue;
    if (t.type === 'income') income += t.amount;
    else if (t.type === 'expense') expense += t.amount;
    else if (t.direction === 'withdraw') withdraw += t.amount;
    else deposit += t.amount;
  }
  const netSaving = deposit - withdraw;
  return { income, expense, deposit, withdraw, netSaving, cashLeft: income - expense - netSaving };
}

export function usedByCategory(list: TxLike[]): Record<string, number> {
  const used: Record<string, number> = {};
  for (const t of list) {
    if (t.type !== 'expense' || !t.categoryId) continue;
    used[t.categoryId] = (used[t.categoryId] ?? 0) + t.amount;
  }
  return used;
}

export type BudgetStatus = 'ok' | 'warning' | 'over';

export function budgetStatus(used: number, budget: number) {
  const remaining = budget - used;
  const percent = budget > 0 ? (used / budget) * 100 : used > 0 ? 100 : 0;
  const status: BudgetStatus =
    used > budget ? 'over' : percent >= WARNING_PERCENT ? 'warning' : 'ok';
  return { remaining, percent, status };
}

/**
 * What can be spent per day: the budget left at the start of today divided by
 * the remaining days. Today's spending does not move the target.
 */
export function dailyTarget(totalBudget: number, spentBeforeToday: number, days: number): number {
  if (days <= 0) return 0;
  return Math.floor(Math.max(0, totalBudget - spentBeforeToday) / days);
}

/** Daily target of one category and what is left of it today; null when it does not apply. */
export function dailyAllowance(budget: number, used: number, todaySpend: number, days: number) {
  if (budget <= 0 || days <= 0 || used > budget) return null;
  const target = dailyTarget(budget, used - todaySpend, days);
  return { target, left: target - todaySpend };
}

export function insights(
  list: TxLike[],
  { period, today, totalBudget }: { period: string; today: string; totalBudget: number },
) {
  const { expense, cashLeft } = summarize(list);
  const top = Object.entries(usedByCategory(list)).sort((a, b) => b[1] - a[1])[0];
  let todaySpend = 0;
  let spentUpToToday = 0;
  for (const t of list) {
    if (t.type !== 'expense') continue;
    if (t.date === today) todaySpend += t.amount;
    if (t.date <= today) spentUpToToday += t.amount;
  }
  const elapsed = daysElapsed(period, today);
  const averagePerDay = elapsed > 0 ? Math.round(spentUpToToday / elapsed) : 0;
  // Future-dated expenses are already known, so never project below them.
  const futureDays = daysInPeriod(period) - elapsed;
  const projectedExpense = Math.max(expense, spentUpToToday + averagePerDay * futureDays);
  return {
    topCategory: top ? { categoryId: top[0], amount: top[1] } : null,
    todaySpend,
    averagePerDay,
    projectedExpense,
    projectedCashLeft: cashLeft - (projectedExpense - expense),
    projectedBudgetLeft: totalBudget - projectedExpense,
    dailyTarget: dailyTarget(totalBudget, expense - todaySpend, daysLeft(period, today)),
    onTrack: projectedExpense <= totalBudget,
  };
}

export const crossedThresholds = (percent: number, thresholds: number[]) =>
  thresholds.filter((t) => percent >= t).sort((a, b) => a - b);
