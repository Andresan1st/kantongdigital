import { AmountSheet } from '@/components/ui';
import { useMutation } from '@/hooks/useMutation';
import { adjustSavings } from '@/repositories/savingsRepo';
import { useAppStore } from '@/store/useAppStore';

/** Sets total savings to the real amount. Open it from a screen that is already visible. */
export function SavingsBalanceSheet({ total, onClose }: { total: number; onClose: () => void }) {
  const today = useAppStore((s) => s.today);
  const { run, busy } = useMutation();
  return (
    <AmountSheet
      title="Tabunganmu sekarang berapa?"
      text="Tulis jumlah sebenarnya. Uang bulan ini tidak ikut berubah."
      initial={total}
      action="Simpan saldo"
      busy={busy}
      onClose={onClose}
      onSave={async (amount) => {
        if (await run((db) => adjustSavings(db, amount, today))) onClose();
      }}
    />
  );
}
