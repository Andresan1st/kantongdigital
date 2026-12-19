import { randomUUID } from 'expo-crypto';
import { write, type Db } from '@/db/client';
import type { SavingsGoal } from '@/domain/types';
import { insertTransaction } from './transactionRepo';

const BALANCE = `CASE WHEN s.direction = 'deposit' THEN t.amount ELSE -t.amount END`;

export function listGoals(db: Db) {
  return db.getAllAsync<SavingsGoal>(
    `SELECT g.id, g.name, g.target_amount AS targetAmount, g.target_date AS targetDate, g.icon,
       COALESCE(SUM(${BALANCE}), 0) AS saved
     FROM savings_goals g
     LEFT JOIN savings_transactions s ON s.goal_id = g.id
     LEFT JOIN transactions t ON t.id = s.transaction_id
     GROUP BY g.id ORDER BY g.created_at`,
  );
}

/** Balance of one pot: a goal id, or null for general savings. */
export async function potBalance(db: Db, goalId: string | null) {
  const row = await db.getFirstAsync<{ balance: number | null }>(
    `SELECT SUM(${BALANCE}) AS balance FROM savings_transactions s
     JOIN transactions t ON t.id = s.transaction_id WHERE s.goal_id IS ?`,
    [goalId],
  );
  return row?.balance ?? 0;
}

export async function totalSavings(db: Db) {
  const row = await db.getFirstAsync<{ balance: number | null }>(
    `SELECT SUM(${BALANCE}) AS balance FROM savings_transactions s
     JOIN transactions t ON t.id = s.transaction_id`,
  );
  return row?.balance ?? 0;
}

/**
 * Sets total savings to the real amount. The difference goes to general savings
 * as an adjustment, so it never counts as this month's cash.
 */
export const adjustSavings = (db: Db, total: number, date: string) =>
  write(db, async () => {
    if (!Number.isSafeInteger(total) || total < 0) throw new Error('Nominal tabungan tidak valid.');
    const diff = total - (await totalSavings(db));
    if (diff === 0) return;
    if ((await potBalance(db, null)) + diff < 0) {
      throw new Error('Total tidak boleh lebih kecil dari isi semua target. Tarik dulu dari targetnya.');
    }
    const first = !(await db.getFirstAsync('SELECT id FROM savings_transactions LIMIT 1'));
    await insertTransaction(db, {
      type: 'saving', amount: Math.abs(diff), categoryId: null, date, paymentMethod: 'transfer', goalId: null,
      description: first ? 'Saldo awal' : 'Penyesuaian saldo',
      direction: diff > 0 ? 'deposit' : 'withdraw', adjustment: true,
    });
  });

export type GoalInput = Pick<SavingsGoal, 'name' | 'targetAmount' | 'targetDate' | 'icon'>;

/** Call inside `write`. */
export async function upsertGoal(db: Db, input: GoalInput, id?: string) {
  const name = input.name.trim();
  if (!name) throw new Error('Nama target wajib diisi.');
  if (!Number.isSafeInteger(input.targetAmount) || input.targetAmount <= 0) {
    throw new Error('Nominal target harus lebih dari nol.');
  }
  if (id) {
    await db.runAsync(
      `UPDATE savings_goals SET name = ?, target_amount = ?, target_date = ?, icon = ?,
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`,
      [name, input.targetAmount, input.targetDate, input.icon, id],
    );
    return id;
  }
  const newId = randomUUID();
  await db.runAsync(
    'INSERT INTO savings_goals (id, name, target_amount, target_date, icon) VALUES (?, ?, ?, ?, ?)',
    [newId, name, input.targetAmount, input.targetDate, input.icon],
  );
  return newId;
}

export const saveGoal = (db: Db, input: GoalInput, id?: string) => write(db, () => upsertGoal(db, input, id));

/** History survives: its rows move to general savings. */
export const deleteGoal = (db: Db, id: string) =>
  write(db, async () => {
    await db.runAsync('DELETE FROM savings_goals WHERE id = ?', [id]);
  });
