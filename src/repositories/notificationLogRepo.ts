import { randomUUID } from 'expo-crypto';
import { write, type Db } from '@/db/client';

/** Records a condition; true only the first time it is seen. */
export const claimNotification = (db: Db, dedupeKey: string, title: string, body: string) =>
  write(db, async () => {
    const result = await db.runAsync(
      'INSERT OR IGNORE INTO notification_logs (id, dedupe_key, title, body) VALUES (?, ?, ?, ?)',
      [randomUUID(), dedupeKey, title, body],
    );
    return result.changes > 0;
  });
