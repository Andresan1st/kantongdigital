import { useLocalSearchParams } from 'expo-router';
import { TransactionForm } from '@/components/domain/TransactionForm';
import { EmptyState, Loading } from '@/components/ui';
import { FormScreen } from '@/components/ui/Screen';
import { useQuery } from '@/hooks/useQuery';
import { getTransaction } from '@/repositories/transactionRepo';

export default function EditTransaction() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error } = useQuery((db) => getTransaction(db, id), id);

  if (data === undefined) return <FormScreen><Loading error={error} height={300} /></FormScreen>;
  if (data === null) {
    return <FormScreen><EmptyState icon="file-question" title="Tidak ditemukan" message="Transaksi ini sudah dihapus." /></FormScreen>;
  }
  return (
    <TransactionForm
      key={data.id}
      id={data.id}
      initial={{
        type: data.type,
        amount: data.amount,
        categoryId: data.categoryId,
        date: data.date,
        description: data.description,
        paymentMethod: data.paymentMethod,
        direction: data.direction,
        goalId: data.goalId,
        adjustment: data.adjustment,
      }}
    />
  );
}
