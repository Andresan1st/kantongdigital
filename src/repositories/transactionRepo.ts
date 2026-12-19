import { randomUUID } from 'expo-crypto';
import { write, type Db } from '@/db/client';
import type { Transaction, TransactionInput, TxType } from '@/domain/types';
import { validateTransaction } from '@/domain/validation';
import { periodOf } from '@/utils/date';

const SELECT = `SELECT t.id, t.type, t.amount, t.category_id AS categoryId, t.date, t.period,
    t.description, t.payment_method AS paymentMethod, t.created_at AS createdAt,
    s.direction, s.goal_id AS goalId,
    c.name AS categoryName, c.icon AS categoryIcon, c.color AS categoryColor,
    g.name AS goalName
  FROM transactions t
  LEFT JOIN categories c ON c.id = t.category_id
  LEFT JOIN savings_transactions s ON s.transaction_id = t.id
  LEFT JOIN savings_goals g ON g.id = s.goal_id`;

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

export function listTransactions(db: Db, f: TransactionFilter): Promise<Transaction[]> {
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
  return db.getAllAsync<Transaction>(sql, params);
}

export const getTransaction = (db: Db, id: string) =>
  db.getFirstAsync<Transaction>(`${SELECT} WHERE t.id = ?`, [id]);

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
  await db.runAsync('DELETE FROM savings_transactions WHERE transaction_id = ?', [transactionId]);
  if (input.type !== 'saving') return;
  await db.runAsync(
    'INSERT INTO savings_transactions (id, transaction_id, goal_id, direction) VALUES (?, ?, ?, ?)',
    [randomUUID(), transactionId, input.goalId, input.direction],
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

/** All time cash position, the "saldo aktual". */
export async function allTimeCash(db: Db): Promise<number> {
  const row = await db.getFirstAsync<{ cash: number | null }>(
    `SELECT SUM(CASE WHEN t.type = 'income' THEN t.amount
                     WHEN t.type = 'expense' THEN -t.amount
                     WHEN s.direction = 'withdraw' THEN t.amount
                     ELSE -t.amount END) AS cash
     FROM transactions t LEFT JOIN savings_transactions s ON s.transaction_id = t.id`,
  );
  return row?.cash ?? 0;
}

export function monthlyTotals(db: Db, fromPeriod: string, toPeriod: string) {
  return db.getAllAsync<{ period: string; income: number; expense: number }>(
    `SELECT period,
       SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) AS income,
       SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) AS expense
     FROM transactions WHERE period BETWEEN ? AND ? GROUP BY period ORDER BY period`,
    [fromPeriod, toPeriod],
  );
}
