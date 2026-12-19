import { useLocalSearchParams } from 'expo-router';
import { TransactionForm } from '@/components/domain/TransactionForm';
import type { SavingDirection, TxType } from '@/domain/types';
import { useAppStore } from '@/store/useAppStore';

export default function NewTransaction() {
  const params = useLocalSearchParams<{ type?: TxType; direction?: SavingDirection; goalId?: string }>();
  const today = useAppStore((s) => s.today);
  const type = params.type ?? 'expense';
  return (
    <TransactionForm
      initial={{
        type,
        amount: 0,
        categoryId: null,
        date: today,
        description: '',
        paymentMethod: 'cash',
        direction: type === 'saving' ? params.direction ?? 'deposit' : null,
        goalId: params.goalId || null,
      }}
    />
  );
}
