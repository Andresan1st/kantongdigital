export type TxType = 'income' | 'expense' | 'saving';
export type SavingDirection = 'deposit' | 'withdraw';
export type PaymentMethod = 'cash' | 'transfer' | 'ewallet' | 'debit';
export type CategoryKind = 'expense' | 'income';

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  kind: CategoryKind;
  isDefault: boolean;
  archived: boolean;
  /** Shows a daily allowance, e.g. food but not bills. */
  isDaily: boolean;
  sortOrder: number;
}

/** Minimal shape the calculations need. */
export interface TxLike {
  type: TxType;
  amount: number;
  categoryId: string | null;
  date: string; // YYYY-MM-DD (Asia/Jakarta)
  direction: SavingDirection | null;
  /** A corrected savings balance: changes savings, never cash. */
  adjustment?: boolean;
}

export interface Transaction extends TxLike {
  id: string;
  period: string; // YYYY-MM
  description: string;
  paymentMethod: PaymentMethod;
  goalId: string | null;
  categoryName: string | null;
  categoryIcon: string | null;
  categoryColor: string | null;
  goalName: string | null;
  createdAt: string;
}

export interface TransactionInput {
  type: TxType;
  amount: number;
  categoryId: string | null;
  date: string;
  description: string;
  paymentMethod: PaymentMethod;
  direction: SavingDirection | null;
  goalId: string | null;
  /** Only read on insert; an edit keeps the stored mark. */
  adjustment?: boolean;
}

export interface Allocation {
  categoryId: string;
  amount: number;
}

export interface BudgetInput {
  plannedIncome: number;
  plannedSaving: number;
  totalBudget: number;
  allocations: Allocation[];
}

export interface MonthlyBudget extends BudgetInput {
  id: string;
  period: string;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  targetDate: string | null;
  icon: string;
  saved: number;
}
