import type { Db } from '@/db/client';
import { budgetStatus, insights, summarize, usedByCategory } from '@/domain/calculations';
import { getBudget, getPreviousBudget } from '@/repositories/budgetRepo';
import { listCategories } from '@/repositories/categoryRepo';
import { totalSavings } from '@/repositories/savingsRepo';
import { allTimeCash, listTransactions } from '@/repositories/transactionRepo';

/** Everything the dashboard and budget screens show for one month. */
export async function loadMonth(db: Db, period: string, today: string) {
  const budget = await getBudget(db, period);
  const previousBudget = await getPreviousBudget(db, period);
  const categories = await listCategories(db, { includeArchived: true });
  const transactions = await listTransactions(db, { period });
  const summary = summarize(transactions);
  const totalBudget = budget?.totalBudget ?? 0;
  const used = usedByCategory(transactions);

  const categoryRows = categories
    .filter((c) => c.kind === 'expense')
    .map((category) => {
      const amount = budget?.allocations.find((a) => a.categoryId === category.id)?.amount ?? 0;
      const spent = used[category.id] ?? 0;
      return { category, budget: amount, used: spent, ...budgetStatus(spent, amount) };
    })
    .filter((r) => r.budget > 0 || r.used > 0)
    .sort((a, b) => b.percent - a.percent || b.used - a.used);

  return {
    period,
    budget,
    previousBudget,
    categories,
    transactions,
    /** Across all months, so the list is not empty on the 1st. */
    recent: await listTransactions(db, { limit: 8 }),
    summary,
    totalBudget,
    total: budgetStatus(summary.expense, totalBudget),
    categoryRows,
    insights: insights(transactions, { period, today, totalBudget }),
    actualBalance: await allTimeCash(db),
    savingsBalance: await totalSavings(db),
  };
}

export type MonthData = Awaited<ReturnType<typeof loadMonth>>;
