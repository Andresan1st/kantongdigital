/** The slice of expo-sqlite the app uses (also implemented by the test driver). */
export interface Db {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params?: (string | number | null)[]): Promise<{ changes: number }>;
  getAllAsync<T>(sql: string, params?: (string | number | null)[]): Promise<T[]>;
  getFirstAsync<T>(sql: string, params?: (string | number | null)[]): Promise<T | null>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

const queues = new WeakMap<Db, Promise<unknown>>();

/**
 * Runs a write atomically. Writes are queued so one transaction can never
 * absorb another's statements. `withExclusiveTransactionAsync` is avoided on
 * purpose: it opens a new connection where foreign keys are switched off.
 */
export function write<T>(db: Db, task: () => Promise<T>): Promise<T> {
  const run = async () => {
    let result!: T;
    await db.withTransactionAsync(async () => {
      result = await task();
    });
    return result;
  };
  const next = (queues.get(db) ?? Promise.resolve()).then(run, run);
  queues.set(db, next.catch(() => {}));
  return next;
}
