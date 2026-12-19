import { isValidDate } from '@/utils/date';
import type { TransactionInput } from './types';

/** Returns a user facing error message, or null when the input is valid. */
export function validateTransaction(input: TransactionInput): string | null {
  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) return 'Nominal harus lebih dari nol.';
  if (!isValidDate(input.date)) return 'Tanggal tidak valid.';
  if (input.type !== 'saving' && !input.categoryId) return 'Pilih kategori terlebih dahulu.';
  if (input.type === 'saving' && !input.direction) return 'Pilih setor atau tarik tabungan.';
  return null;
}
