import type { BudgetInput, TransactionInput } from '@/domain/types';
import { upsertBudget } from '@/repositories/budgetRepo';
import { upsertGoal } from '@/repositories/savingsRepo';
import { insertTransaction } from '@/repositories/transactionRepo';
import { addPeriods, daysInPeriod, jakartaToday, periodOf } from '@/utils/date';
import { write, type Db } from './client';
import { markDailyCategories, seedCategories } from './migrations';

async function wipe(db: Db) {
  // Settings stay, so theme and onboarding are not lost.
  for (const table of ['transactions', 'savings_goals', 'monthly_budgets', 'notification_logs']) {
    await db.runAsync(`DELETE FROM ${table}`);
  }
  await db.runAsync('DELETE FROM categories');
  await seedCategories(db);
  await markDailyCategories(db);
}

export const resetData = (db: Db) => write(db, () => wipe(db));

const BUDGET: BudgetInput = {
  plannedIncome: 8_000_000,
  plannedSaving: 1_500_000,
  totalBudget: 4_500_000,
  allocations: [
    ['cat-makan', 2_000_000], ['cat-transport', 500_000], ['cat-kopi', 300_000],
    ['cat-belanja', 500_000], ['cat-hiburan', 300_000], ['cat-tagihan', 600_000], ['cat-lain', 300_000],
  ].map(([categoryId, amount]) => ({ categoryId: categoryId as string, amount: amount as number })),
};

// [day, category, amount, description]
const EXPENSES: [number, string, number, string][] = [
  [1, 'cat-tagihan', 450_000, 'Listrik & internet'], [1, 'cat-makan', 45_000, 'Sarapan'],
  [2, 'cat-transport', 100_000, 'Isi bensin'], [3, 'cat-makan', 150_000, 'Makan malam keluarga'],
  [3, 'cat-kopi', 35_000, 'Kopi susu'], [4, 'cat-makan', 60_000, 'Makan siang'],
  [5, 'cat-belanja', 100_000, 'Belanja bulanan'], [6, 'cat-hiburan', 50_000, 'Nonton'],
  [7, 'cat-makan', 120_000, 'Pesan antar'], [8, 'cat-kopi', 65_000, 'Nongkrong'],
  [9, 'cat-transport', 100_000, 'Isi bensin'], [10, 'cat-makan', 200_000, 'Groceries'],
  [11, 'cat-makan', 55_000, 'Makan siang'], [12, 'cat-kopi', 50_000, 'Kopi'],
  [13, 'cat-makan', 120_000, 'Makan akhir pekan'], [14, 'cat-makan', 50_000, 'Makan siang'],
  [16, 'cat-belanja', 180_000, 'Kaos'], [20, 'cat-makan', 250_000, 'Traktir teman'],
  [24, 'cat-lain', 75_000, 'Parkir & lain-lain'], [27, 'cat-transport', 120_000, 'Isi bensin'],
];

/** Replaces all data with a previous and a current month of examples. */
export function loadSampleData(db: Db, today: string = jakartaToday()) {
  return write(db, async () => {
    await wipe(db);
    const current = periodOf(today);
    const goalId = await upsertGoal(db, { name: 'Dana Darurat', targetAmount: 15_000_000, targetDate: null, icon: 'shield-check' });
    await upsertGoal(db, { name: 'Liburan', targetAmount: 5_000_000, targetDate: null, icon: 'airplane' });

    for (const period of [addPeriods(current, -1), current]) {
      await upsertBudget(db, period, BUDGET);
      // Nothing in the sample is dated in the future.
      const lastDay = period === current ? Number(today.slice(8)) : daysInPeriod(period);
      const date = (day: number) => `${period}-${String(Math.min(day, lastDay)).padStart(2, '0')}`;
      const base: TransactionInput = {
        type: 'expense', amount: 1, categoryId: null, date: date(1), description: '',
        paymentMethod: 'ewallet', direction: null, goalId: null,
      };
      await insertTransaction(db, { ...base, type: 'income', amount: 8_000_000, categoryId: 'cat-gaji', description: 'Gaji bulanan', paymentMethod: 'transfer' });
      await insertTransaction(db, { ...base, type: 'saving', amount: 1_500_000, direction: 'deposit', goalId, description: 'Sisihkan tabungan', paymentMethod: 'transfer' });
      for (const [day, categoryId, amount, description] of EXPENSES) {
        if (day > lastDay) continue;
        await insertTransaction(db, { ...base, categoryId, amount, description, date: date(day) });
      }
    }
  });
}
