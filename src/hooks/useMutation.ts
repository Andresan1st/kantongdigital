import { useCallback, useRef, useState } from 'react';
import { Alert } from 'react-native';
import type { Db } from '@/db/client';
import { evaluateAlerts } from '@/services/notificationService';
import { useAppStore } from '@/store/useAppStore';
import { useDb } from './useDb';

/**
 * Runs a write, refreshes every screen and checks reminders. Ignores double
 * taps and shows errors to the user. Resolves true on success.
 */
export function useMutation() {
  const db = useDb();
  const bump = useAppStore((s) => s.bump);
  const running = useRef(false);
  const [busy, setBusy] = useState(false);

  const run = useCallback(
    async (task: (db: Db) => Promise<unknown>) => {
      if (running.current) return false;
      running.current = true;
      setBusy(true);
      try {
        await task(db);
        bump();
        evaluateAlerts(db).catch((e) => console.warn('Reminder check failed', e));
        return true;
      } catch (e) {
        Alert.alert('Gagal', e instanceof Error ? e.message : String(e));
        return false;
      } finally {
        running.current = false;
        setBusy(false);
      }
    },
    [db, bump],
  );

  return { run, busy };
}
