import type { Db } from '@/db/client';

// Real SQLite through Node's built-in driver, shaped like expo-sqlite.
const { DatabaseSync } = require('node:sqlite');

export function createTestDb(): Db {
  const raw = new DatabaseSync(':memory:');
  const db: Db = {
    execAsync: async (sql) => raw.exec(sql),
    runAsync: async (sql, params = []) => ({ changes: Number(raw.prepare(sql).run(...params).changes) }),
    getAllAsync: async <T,>(sql: string, params: any[] = []) =>
      raw.prepare(sql).all(...params).map((r: object) => ({ ...r })) as T[],
    getFirstAsync: async <T,>(sql: string, params: any[] = []) => {
      const row = raw.prepare(sql).get(...params);
      return (row ? { ...row } : null) as T | null;
    },
    withTransactionAsync: async (task) => {
      raw.exec('BEGIN');
      try {
        await task();
        raw.exec('COMMIT');
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      }
    },
  };
  return db;
}
