import { randomUUID } from 'expo-crypto';
import { write, type Db } from '@/db/client';
import type { BudgetInput, MonthlyBudget } from '@/domain/types';

const SELECT = `SELECT id, period, planned_income AS plannedIncome, planned_saving AS plannedSaving,
  total_budget AS totalBudget FROM monthly_budgets`;

async function withAllocations(db: Db, row: Omit<MonthlyBudget, 'allocations'> | null) {
  if (!row) return null;
  const allocations = await db.getAllAsync<{ categoryId: string; amount: number }>(
    `SELECT a.category_id AS categoryId, a.amount FROM budget_allocations a
     JOIN categories c ON c.id = a.category_id WHERE a.budget_id = ? ORDER BY c.sort_order`,
    [row.id],
  );
  return { ...row, allocations } as MonthlyBudget;
}

export const getBudget = async (db: Db, period: string) =>
  withAllocations(db, await db.getFirstAsync(`${SELECT} WHERE period = ?`, [period]));

/** The latest budget before `period`, used by "copy previous month". */
export const getPreviousBudget = async (db: Db, period: string) =>
  withAllocations(
    db,
    await db.getFirstAsync(`${SELECT} WHERE period < ? ORDER BY period DESC LIMIT 1`, [period]),
  );

/** Call inside `write`. */
export async function upsertBudget(db: Db, period: string, input: BudgetInput) {
  const amounts = [input.plannedIncome, input.plannedSaving, input.totalBudget,
    ...input.allocations.map((a) => a.amount)];
  if (amounts.some((n) => !Number.isSafeInteger(n) || n < 0)) throw new Error('Nominal budget tidak valid.');

  await db.runAsync(
    `INSERT INTO monthly_budgets (id, period, planned_income, planned_saving, total_budget)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(period) DO UPDATE SET planned_income = excluded.planned_income,
       planned_saving = excluded.planned_saving, total_budget = excluded.total_budget,
       updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')`,
    [randomUUID(), period, input.plannedIncome, input.plannedSaving, input.totalBudget],
  );
  const budget = await db.getFirstAsync<{ id: string }>('SELECT id FROM monthly_budgets WHERE period = ?', [period]);
  await db.runAsync('DELETE FROM budget_allocations WHERE budget_id = ?', [budget!.id]);
  for (const a of input.allocations) {
    if (a.amount === 0) continue;
    await db.runAsync(
      'INSERT INTO budget_allocations (id, budget_id, category_id, amount) VALUES (?, ?, ?, ?)',
      [randomUUID(), budget!.id, a.categoryId, a.amount],
    );
  }
}

export const saveBudget = (db: Db, period: string, input: BudgetInput) =>
  write(db, () => upsertBudget(db, period, input));

/** Changes one category and moves the total by the same difference. */
export const setAllocation = (db: Db, period: string, categoryId: string, amount: number) =>
  write(db, async () => {
    const budget = (await getBudget(db, period)) ?? { plannedIncome: 0, plannedSaving: 0, totalBudget: 0, allocations: [] };
    const old = budget.allocations.find((a) => a.categoryId === categoryId)?.amount ?? 0;
    await upsertBudget(db, period, {
      ...budget,
      totalBudget: Math.max(0, budget.totalBudget - old + amount),
      allocations: [...budget.allocations.filter((a) => a.categoryId !== categoryId), { categoryId, amount }],
    });
  });

/** Copies the plan only. Transactions and leftovers never carry over. */
export async function copyBudget(db: Db, fromPeriod: string, toPeriod: string) {
  const source = await getBudget(db, fromPeriod);
  if (!source) throw new Error('Budget bulan sebelumnya tidak ditemukan.');
  await saveBudget(db, toPeriod, source);
}
