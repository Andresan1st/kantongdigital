import { useEffect, useState } from 'react';
import type { Db } from '@/db/client';
import { useAppStore } from '@/store/useAppStore';
import { useDb } from './useDb';

/**
 * Reads from SQLite and reads again whenever data changes, the Jakarta day
 * rolls over, or `key` changes. Previous data stays visible while reloading.
 */
export function useQuery<T>(load: (db: Db) => Promise<T>, key = '') {
  const db = useDb();
  const version = useAppStore((s) => s.dataVersion);
  const today = useAppStore((s) => s.today);
  const [state, setState] = useState<{ data?: T; error?: Error; key?: string }>({});

  useEffect(() => {
    let cancelled = false;
    load(db).then(
      (data) => !cancelled && setState({ data, key }),
      (error) => !cancelled && setState({ error, key }),
    );
    return () => {
      cancelled = true;
    };
    // `load` is intentionally not a dependency: `key` describes its inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, version, today, key]);

  return state;
}
