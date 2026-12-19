import { migrate } from '@/db/migrations';
import { loadSampleData, resetData } from '@/db/sampleData';
import { summarize, usedByCategory } from '@/domain/calculations';
import { pendingAlerts } from '@/domain/alerts';
import type { TransactionInput } from '@/domain/types';
import { copyBudget, getBudget, saveBudget } from '@/repositories/budgetRepo';
import { categoryUsage, deleteCategory, listCategories, saveCategory } from '@/repositories/categoryRepo';
import { claimNotification } from '@/repositories/notificationLogRepo';
import { deleteGoal, listGoals, saveGoal } from '@/repositories/savingsRepo';
import { DEFAULT_SETTINGS, getSettings, saveSettings } from '@/repositories/settingsRepo';
import {
  createTransaction, deleteTransaction, listTransactions, updateTransaction,
} from '@/repositories/transactionRepo';
import { createTestDb } from './helpers/testDb';

jest.mock('expo-crypto', () => ({ randomUUID: () => require('node:crypto').randomUUID() }));

const input = (p: Partial<TransactionInput>): TransactionInput => ({
  type: 'expense', amount: 50_000, categoryId: 'cat-makan', date: '2026-12-10',
  description: 'Makan siang', paymentMethod: 'cash', direction: null, goalId: null, ...p,
});

async function setup() {
  const db = createTestDb();
  await migrate(db);
  return db;
}
const used = async (db: Awaited<ReturnType<typeof setup>>, period = '2026-12') =>
  usedByCategory(await listTransactions(db, { period }))['cat-makan'] ?? 0;

describe('migration', () => {
  it('seeds defaults once and is safe to run again', async () => {
    const db = await setup();
    await migrate(db);
    expect(await listCategories(db, { kind: 'expense' })).toHaveLength(10);
  });
});

describe('transactions', () => {
  it('recalculates after edit and delete', async () => {
    const db = await setup();
    const id = await createTransaction(db, input({}));
    expect(await used(db)).toBe(50_000);
    await updateTransaction(db, id, input({ amount: 80_000 }));
    expect(await used(db)).toBe(80_000);
    await updateTransaction(db, id, input({ amount: 80_000, date: '2026-11-30' }));
    expect(await used(db)).toBe(0);
    expect(await used(db, '2026-11')).toBe(80_000);
    await deleteTransaction(db, id);
    expect(await used(db, '2026-11')).toBe(0);
  });

  it('rejects invalid input without writing', async () => {
    const db = await setup();
    await expect(createTransaction(db, input({ amount: 0 }))).rejects.toThrow(/Nominal/);
    expect(await listTransactions(db, {})).toHaveLength(0);
  });

  it('filters, searches and sorts', async () => {
    const db = await setup();
    await createTransaction(db, input({ date: '2026-12-01', description: 'Sarapan' }));
    await createTransaction(db, input({ date: '2026-12-05', categoryId: 'cat-kopi', description: 'Es susu' }));
    await createTransaction(db, input({ type: 'income', categoryId: 'cat-gaji', date: '2026-12-03' }));
    const oldest = await listTransactions(db, { sort: 'oldest' });
    expect(oldest.map((t) => t.date)).toEqual(['2026-12-01', '2026-12-03', '2026-12-05']);
    expect(await listTransactions(db, { type: 'expense' })).toHaveLength(2);
    expect(await listTransactions(db, { categoryId: 'cat-kopi' })).toHaveLength(1);
    expect(await listTransactions(db, { search: 'kopi' })).toHaveLength(1);
    expect(await listTransactions(db, { search: 'SARAP' })).toHaveLength(1);
    expect(await listTransactions(db, { from: '2026-12-02', to: '2026-12-04' })).toHaveLength(1);
    expect(await listTransactions(db, { limit: 2 })).toHaveLength(2);
  });
});

describe('savings', () => {
  it('writes both rows, protects the balance and rolls back', async () => {
    const db = await setup();
    const goalId = await saveGoal(db, { name: 'Darurat', targetAmount: 1_000_000, targetDate: null, icon: 'shield' });
    const saving = (p: Partial<TransactionInput>) =>
      input({ type: 'saving', categoryId: null, direction: 'deposit', goalId, amount: 300_000, ...p });
    const dep = await createTransaction(db, saving({}));
    await expect(createTransaction(db, saving({ direction: 'withdraw', amount: 400_000 }))).rejects.toThrow(/Saldo/);
    await createTransaction(db, saving({ direction: 'withdraw', amount: 100_000 }));
    expect((await listGoals(db))[0].saved).toBe(200_000);
    await expect(deleteTransaction(db, dep)).rejects.toThrow(/Saldo/);
    expect((await listGoals(db))[0].saved).toBe(200_000);
    const s = summarize(await listTransactions(db, {}));
    expect(s.expense).toBe(0);
    expect(s.netSaving).toBe(200_000);
    await deleteGoal(db, goalId);
    expect(await listTransactions(db, { type: 'saving' })).toHaveLength(2);
  });

  it('removes the extension row when a saving becomes an expense', async () => {
    const db = await setup();
    const id = await createTransaction(db, input({ type: 'saving', categoryId: null, direction: 'deposit' }));
    await updateTransaction(db, id, input({}));
    const rows = await db.getAllAsync('SELECT * FROM savings_transactions');
    expect(rows).toHaveLength(0);
  });
});

describe('budgets and categories', () => {
  it('keeps months separate and copies configuration only', async () => {
    const db = await setup();
    await saveBudget(db, '2026-11', {
      plannedIncome: 8_000_000, plannedSaving: 1_000_000, totalBudget: 4_000_000,
      allocations: [{ categoryId: 'cat-makan', amount: 2_000_000 }, { categoryId: 'cat-kopi', amount: 0 }],
    });
    expect(await getBudget(db, '2026-12')).toBeNull();
    await copyBudget(db, '2026-11', '2026-12');
    const dec = (await getBudget(db, '2026-12'))!;
    expect(dec.totalBudget).toBe(4_000_000);
    expect(dec.allocations).toEqual([{ categoryId: 'cat-makan', amount: 2_000_000 }]);
    await saveBudget(db, '2026-12', { ...dec, allocations: [] });
    expect((await getBudget(db, '2026-11'))!.allocations).toHaveLength(1);
  });

  it('only deletes unused categories', async () => {
    const db = await setup();
    const id = await saveCategory(db, { name: 'Kucing', icon: 'cat', color: '#000', kind: 'expense' });
    expect(await categoryUsage(db, id)).toEqual({ transactions: 0, allocations: 0 });
    await createTransaction(db, input({ categoryId: id }));
    await expect(deleteCategory(db, id)).rejects.toThrow(/dipakai/);
    const other = await saveCategory(db, { name: 'Ikan', icon: 'fish', color: '#000', kind: 'expense' });
    await deleteCategory(db, other);
    expect((await listCategories(db)).some((c) => c.id === other)).toBe(false);
  });
});

describe('settings and notifications', () => {
  it('merges settings over defaults', async () => {
    const db = await setup();
    expect(await getSettings(db)).toEqual(DEFAULT_SETTINGS);
    await saveSettings(db, { onboarded: true, reminderHour: 9 });
    expect(await getSettings(db)).toEqual({ ...DEFAULT_SETTINGS, onboarded: true, reminderHour: 9 });
  });

  it('never claims the same condition twice', async () => {
    const db = await setup();
    expect(await claimNotification(db, 'k', 't', 'b')).toBe(true);
    expect(await claimNotification(db, 'k', 't', 'b')).toBe(false);
  });

  it('alerts on the highest crossed category threshold', () => {
    const alerts = pendingAlerts({
      period: '2026-12', today: '2026-12-10', totalBudget: 1_000_000, settings: DEFAULT_SETTINGS,
      categories: [{ id: 'm', name: 'Makan' }], allocations: [{ categoryId: 'm', amount: 500_000 }],
      transactions: [{ type: 'expense', amount: 460_000, categoryId: 'm', date: '2026-12-09', direction: null }],
    });
    expect(alerts).toHaveLength(1);
    expect(alerts[0].key).toBe('cat:m:2026-12:90');
    expect(alerts[0].alsoMark).toEqual(['cat:m:2026-12:50', 'cat:m:2026-12:75']);
  });
});

describe('sample data', () => {
  it('loads and resets', async () => {
    const db = await setup();
    await loadSampleData(db, '2026-12-14');
    const list = await listTransactions(db, {});
    expect(list.length).toBeGreaterThan(20);
    expect(list.every((t) => t.date <= '2026-12-14')).toBe(true);
    expect(await getBudget(db, '2026-11')).not.toBeNull();
    await loadSampleData(db, '2027-01-01');
    expect((await listTransactions(db, { period: '2027-01' })).length).toBeGreaterThan(0);
    await resetData(db);
    expect(await listTransactions(db, {})).toHaveLength(0);
    expect(await listCategories(db, { kind: 'expense' })).toHaveLength(10);
  });
});
