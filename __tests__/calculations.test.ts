import {
  budgetStatus, crossedThresholds, dailyAllowance, dailyTarget, insights, summarize, usedByCategory,
} from '@/domain/calculations';
import { validateTransaction } from '@/domain/validation';
import type { TransactionInput, TxLike } from '@/domain/types';

const tx = (p: Partial<TxLike>): TxLike => ({
  type: 'expense', amount: 0, categoryId: 'makan', date: '2026-12-10', direction: null, ...p,
});

describe('summarize', () => {
  const list = [
    tx({ type: 'income', amount: 8_000_000, categoryId: 'gaji' }),
    tx({ amount: 750_000 }),
    tx({ amount: 200_000, categoryId: 'bensin' }),
    tx({ type: 'saving', amount: 1_000_000, categoryId: null, direction: 'deposit' }),
    tx({ type: 'saving', amount: 250_000, categoryId: null, direction: 'withdraw' }),
  ];
  it('keeps savings out of expense and never double counts', () => {
    expect(summarize(list)).toEqual({
      income: 8_000_000, expense: 950_000, deposit: 1_000_000, withdraw: 250_000,
      netSaving: 750_000, cashLeft: 6_300_000,
    });
  });
  it('ignores savings adjustments, which move no cash', () => {
    const adjusted = [
      ...list,
      tx({ type: 'saving', amount: 12_000_000, categoryId: null, direction: 'deposit', adjustment: true }),
      tx({ type: 'saving', amount: 500_000, categoryId: null, direction: 'withdraw', adjustment: true }),
    ];
    expect(summarize(adjusted)).toEqual(summarize(list));
  });
  it('sums expense per category only', () => {
    expect(usedByCategory(list)).toEqual({ makan: 750_000, bensin: 200_000 });
  });
});

describe('budgetStatus', () => {
  it('computes remaining and percent', () => {
    expect(budgetStatus(1_500_000, 4_000_000)).toEqual({ remaining: 2_500_000, percent: 37.5, status: 'ok' });
  });
  it('warns near the limit', () => {
    expect(budgetStatus(75, 100).status).toBe('warning');
    expect(budgetStatus(100, 100)).toEqual({ remaining: 0, percent: 100, status: 'warning' });
  });
  it('allows over budget with negative remaining', () => {
    expect(budgetStatus(120, 100)).toEqual({ remaining: -20, percent: 120, status: 'over' });
  });
  it('treats spending without a budget as over', () => {
    expect(budgetStatus(10, 0).status).toBe('over');
    expect(budgetStatus(0, 0)).toEqual({ remaining: 0, percent: 0, status: 'ok' });
  });
});

describe('dailyTarget', () => {
  it('divides what was left this morning by the days left', () => {
    expect(dailyTarget(4_000_000, 1_600_000, 18)).toBe(133_333);
  });
  it('is never negative and handles past months', () => {
    expect(dailyTarget(100, 500, 10)).toBe(0);
    expect(dailyTarget(100, 0, 0)).toBe(0);
  });
});

describe('dailyAllowance', () => {
  it('shows what is left of today', () => {
    expect(dailyAllowance(1_500_000, 600_000, 50_000, 10)).toEqual({ target: 95_000, left: 45_000 });
  });
  it('goes negative when today is overspent', () => {
    expect(dailyAllowance(1_000_000, 200_000, 200_000, 10)).toEqual({ target: 100_000, left: -100_000 });
  });
  it('gives everything that is left on the last day', () => {
    expect(dailyAllowance(300_000, 250_000, 0, 1)).toEqual({ target: 50_000, left: 50_000 });
  });
  it('does not apply without a budget or days left, or once the budget is gone', () => {
    expect(dailyAllowance(200_000, 800_000, 0, 13)).toBeNull();
    expect(dailyAllowance(0, 10, 10, 5)).toBeNull();
    expect(dailyAllowance(100, 0, 0, 0)).toBeNull();
  });
});

describe('insights', () => {
  const list = [
    tx({ amount: 300_000, date: '2026-12-01' }),
    tx({ amount: 100_000, date: '2026-12-10', categoryId: 'kopi' }),
    tx({ type: 'income', amount: 5_000_000, categoryId: 'gaji' }),
  ];
  it('derives today, average, projection and tracking', () => {
    const r = insights(list, { period: '2026-12', today: '2026-12-10', totalBudget: 1_000_000 });
    expect(r.topCategory).toEqual({ categoryId: 'makan', amount: 300_000 });
    expect(r.todaySpend).toBe(100_000);
    expect(r.averagePerDay).toBe(40_000);
    expect(r.projectedExpense).toBe(400_000 + 40_000 * 21);
    expect(r.projectedCashLeft).toBe(4_600_000 - 40_000 * 21);
    expect(r.dailyTarget).toBe(Math.floor(700_000 / 22));
    expect(r.onTrack).toBe(false);
  });
});

describe('crossedThresholds', () => {
  it('returns every reached threshold ascending', () => {
    expect(crossedThresholds(92, [90, 50, 100, 75])).toEqual([50, 75, 90]);
    expect(crossedThresholds(10, [50])).toEqual([]);
  });
});

describe('validateTransaction', () => {
  const base: TransactionInput = {
    type: 'expense', amount: 50_000, categoryId: 'makan', date: '2026-12-10',
    description: '', paymentMethod: 'cash', direction: null, goalId: null,
  };
  it('accepts a valid expense', () => expect(validateTransaction(base)).toBeNull());
  it.each([0, -1, 1.5, NaN])('rejects amount %p', (amount) => {
    expect(validateTransaction({ ...base, amount })).toMatch(/Nominal/);
  });
  it('requires a category and a real date', () => {
    expect(validateTransaction({ ...base, categoryId: null })).toMatch(/kategori/i);
    expect(validateTransaction({ ...base, date: '2026-02-30' })).toMatch(/Tanggal/);
  });
  it('requires a direction for savings', () => {
    expect(validateTransaction({ ...base, type: 'saving', categoryId: null })).toMatch(/tabungan/i);
  });
});
