import { randomUUID } from 'expo-crypto';
import { write, type Db } from '@/db/client';
import type { Transaction, TransactionInput, TxType } from '@/domain/types';
import { validateTransaction } from '@/domain/validation';
import { periodOf } from '@/utils/date';

const SELECT = `SELECT t.id, t.type, t.amount, t.category_id AS categoryId, t.date, t.period,
    t.description, t.payment_method AS paymentMethod, t.created_at AS createdAt,
    s.direction, s.goal_id AS goalId, COALESCE(s.is_adjustment, 0) AS adjustment,
    c.name AS categoryName, c.icon AS categoryIcon, c.color AS categoryColor,
    g.name AS goalName
  FROM transactions t
  LEFT JOIN categories c ON c.id = t.category_id
  LEFT JOIN savings_transactions s ON s.transaction_id = t.id
  LEFT JOIN savings_goals g ON g.id = s.goal_id`;

const map = (r: Transaction): Transaction => ({ ...r, adjustment: !!r.adjustment });

export interface TransactionFilter {
  period?: string;
  from?: string;
  to?: string;
  type?: TxType;
  categoryId?: string;
  search?: string;
  sort?: 'newest' | 'oldest';
  limit?: number;
}

export async function listTransactions(db: Db, f: TransactionFilter): Promise<Transaction[]> {
  const where: string[] = [];
  const params: (string | number)[] = [];
  const add = (clause: string, ...values: (string | number)[]) => {
    where.push(clause);
    params.push(...values);
  };
  if (f.period) add('t.period = ?', f.period);
  if (f.from) add('t.date >= ?', f.from);
  if (f.to) add('t.date <= ?', f.to);
  if (f.type) add('t.type = ?', f.type);
  if (f.categoryId) add('t.category_id = ?', f.categoryId);
  const search = f.search?.trim();
  if (search) {
    const like = `%${search.replace(/[\\%_]/g, '\\$&')}%`;
    add(
      `(t.description LIKE ? ESCAPE '\\' OR c.name LIKE ? ESCAPE '\\' OR g.name LIKE ? ESCAPE '\\')`,
      like, like, like,
    );
  }
  const dir = f.sort === 'oldest' ? 'ASC' : 'DESC';
  let sql = `${SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    ORDER BY t.date ${dir}, t.created_at ${dir}`;
  if (f.limit) { sql += ' LIMIT ?'; params.push(f.limit); }
  return (await db.getAllAsync<Transaction>(sql, params)).map(map);
}

export async function getTransaction(db: Db, id: string): Promise<Transaction | null> {
  const row = await db.getFirstAsync<Transaction>(`${SELECT} WHERE t.id = ?`, [id]);
  return row ? map(row) : null;
}

/** No savings pot (per goal, or the general one) may go below zero. */
async function assertSavingsNotNegative(db: Db) {
  const bad = await db.getFirstAsync(
    `SELECT s.goal_id FROM savings_transactions s JOIN transactions t ON t.id = s.transaction_id
     GROUP BY s.goal_id
     HAVING SUM(CASE WHEN s.direction = 'deposit' THEN t.amount ELSE -t.amount END) < 0`,
  );
  if (bad) throw new Error('Saldo tabungan tidak cukup untuk perubahan ini.');
}

async function writeSavingRow(db: Db, transactionId: string, input: TransactionInput) {
  const previous = await db.getFirstAsync<{ adjustment: number }>(
    'SELECT is_adjustment AS adjustment FROM savings_transactions WHERE transaction_id = ?',
    [transactionId],
  );
  await db.runAsync('DELETE FROM savings_transactions WHERE transaction_id = ?', [transactionId]);
  if (input.type !== 'saving') return;
  await db.runAsync(
    'INSERT INTO savings_transactions (id, transaction_id, goal_id, direction, is_adjustment) VALUES (?, ?, ?, ?, ?)',
    [randomUUID(), transactionId, input.goalId, input.direction, previous?.adjustment ?? (input.adjustment ? 1 : 0)],
  );
}

function assertValid(input: TransactionInput) {
  const error = validateTransaction(input);
  if (error) throw new Error(error);
}

const values = (input: TransactionInput) => [
  input.type,
  input.amount,
  input.type === 'saving' ? null : input.categoryId,
  input.date,
  periodOf(input.date),
  input.description.trim(),
  input.paymentMethod,
];

/** Call inside `write`. Also used by the sample data loader. */
export async function insertTransaction(db: Db, input: TransactionInput): Promise<string> {
  assertValid(input);
  const id = randomUUID();
  await db.runAsync(
    `INSERT INTO transactions (id, type, amount, category_id, date, period, description, payment_method)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, ...values(input)],
  );
  await writeSavingRow(db, id, input);
  return id;
}

export const createTransaction = (db: Db, input: TransactionInput) =>
  write(db, async () => {
    const id = await insertTransaction(db, input);
    await assertSavingsNotNegative(db);
    return id;
  });

export const updateTransaction = (db: Db, id: string, input: TransactionInput) =>
  write(db, async () => {
    assertValid(input);
    const result = await db.runAsync(
      `UPDATE transactions SET type = ?, amount = ?, category_id = ?, date = ?, period = ?,
         description = ?, payment_method = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = ?`,
      [...values(input), id],
    );
    if (!result.changes) throw new Error('Transaksi tidak ditemukan.');
    await writeSavingRow(db, id, input);
    await assertSavingsNotNegative(db);
  });

export const deleteTransaction = (db: Db, id: string) =>
  write(db, async () => {
    await db.runAsync('DELETE FROM transactions WHERE id = ?', [id]);
    await assertSavingsNotNegative(db);
  });

export function monthlyTotals(db: Db, fromPeriod: string, toPeriod: string) {
  return db.getAllAsync<{ period: string; income: number; expense: number }>(
    `SELECT period,
       SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) AS income,
       SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) AS expense
     FROM transactions WHERE period BETWEEN ? AND ? GROUP BY period ORDER BY period`,
    [fromPeriod, toPeriod],
  );
}

/** Times each category was used since `from`, to show frequent ones first. */
export async function categoryCounts(db: Db, from: string): Promise<Record<string, number>> {
  const rows = await db.getAllAsync<{ id: string; n: number }>(
    `SELECT category_id AS id, COUNT(*) AS n FROM transactions
     WHERE category_id IS NOT NULL AND date >= ? GROUP BY category_id`,
    [from],
  );
  return Object.fromEntries(rows.map((r) => [r.id, r.n]));
}

/** Which first steps were ever done; drives the guide on the home screen. */
export async function firstSteps(db: Db) {
  const row = await db.getFirstAsync<Record<'savings' | 'income' | 'budget' | 'expense', number>>(
    `SELECT EXISTS (SELECT 1 FROM transactions WHERE type = 'saving') AS savings,
            EXISTS (SELECT 1 FROM transactions WHERE type = 'income') AS income,
            EXISTS (SELECT 1 FROM monthly_budgets) AS budget,
            EXISTS (SELECT 1 FROM transactions WHERE type = 'expense') AS expense`,
  );
  return { savings: !!row?.savings, income: !!row?.income, budget: !!row?.budget, expense: !!row?.expense };
}
