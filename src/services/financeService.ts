import type { Db } from '@/db/client';
import { budgetStatus, dailyAllowance, summarize, usedByCategory } from '@/domain/calculations';
import { getBudget, getPreviousBudget } from '@/repositories/budgetRepo';
import { listCategories } from '@/repositories/categoryRepo';
import { totalSavings } from '@/repositories/savingsRepo';
import { firstSteps, listTransactions } from '@/repositories/transactionRepo';
import { daysLeft, periodOf } from '@/utils/date';

/** Everything the home and category screens show for one month. */
export async function loadMonth(db: Db, period: string, today: string) {
  const budget = await getBudget(db, period);
  const transactions = await listTransactions(db, { period });
  const summary = summarize(transactions);
  const totalBudget = budget?.totalBudget ?? 0;
  const used = usedByCategory(transactions);
  const usedToday = usedByCategory(transactions.filter((t) => t.date === today));
  const isCurrent = period === periodOf(today);

  // Kept in category order, so a row stays in the same place all month.
  const categoryRows = (await listCategories(db, { kind: 'expense', includeArchived: true }))
    .map((category) => {
      const amount = budget?.allocations.find((a) => a.categoryId === category.id)?.amount ?? 0;
      const spent = used[category.id] ?? 0;
      return {
        category,
        budget: amount,
        used: spent,
        ...budgetStatus(spent, amount),
        daily: isCurrent && category.isDaily
          ? dailyAllowance(amount, spent, usedToday[category.id] ?? 0, daysLeft(period, today))
          : null,
      };
    });

  return {
    period,
    budget,
    previousBudget: await getPreviousBudget(db, period),
    transactions,
    summary,
    totalBudget,
    total: budgetStatus(summary.expense, totalBudget),
    categoryRows: categoryRows.filter((r) => r.budget > 0 || r.used > 0),
    savingsBalance: await totalSavings(db),
    steps: await firstSteps(db),
  };
}

export type MonthData = Awaited<ReturnType<typeof loadMonth>>;
