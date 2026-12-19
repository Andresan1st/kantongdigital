import type { Db } from './client';
import { DEFAULT_CATEGORIES } from './seed';

const stamps = `
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))`;

/**
 * Append only. Never edit a released migration: add a new one so existing
 * users keep their data.
 */
const MIGRATIONS: ((db: Db) => Promise<void>)[] = [
  async (db) => {
    await db.execAsync(`
      CREATE TABLE categories (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        icon TEXT NOT NULL,
        color TEXT NOT NULL,
        kind TEXT NOT NULL CHECK (kind IN ('expense','income')),
        is_default INTEGER NOT NULL DEFAULT 0,
        archived INTEGER NOT NULL DEFAULT 0,
        sort_order INTEGER NOT NULL DEFAULT 0,
        ${stamps}
      );
      CREATE TABLE monthly_budgets (
        id TEXT PRIMARY KEY NOT NULL,
        period TEXT NOT NULL UNIQUE,
        planned_income INTEGER NOT NULL DEFAULT 0,
        planned_saving INTEGER NOT NULL DEFAULT 0,
        total_budget INTEGER NOT NULL DEFAULT 0,
        ${stamps}
      );
      CREATE TABLE budget_allocations (
        id TEXT PRIMARY KEY NOT NULL,
        budget_id TEXT NOT NULL REFERENCES monthly_budgets(id) ON DELETE CASCADE,
        category_id TEXT NOT NULL REFERENCES categories(id),
        amount INTEGER NOT NULL CHECK (amount >= 0),
        ${stamps},
        UNIQUE (budget_id, category_id)
      );
      CREATE TABLE transactions (
        id TEXT PRIMARY KEY NOT NULL,
        type TEXT NOT NULL CHECK (type IN ('income','expense','saving')),
        amount INTEGER NOT NULL CHECK (amount > 0),
        category_id TEXT REFERENCES categories(id),
        date TEXT NOT NULL,
        period TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        payment_method TEXT NOT NULL CHECK (payment_method IN ('cash','transfer','ewallet','debit')),
        ${stamps}
      );
      CREATE TABLE savings_goals (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        target_amount INTEGER NOT NULL CHECK (target_amount > 0),
        target_date TEXT,
        icon TEXT NOT NULL,
        ${stamps}
      );
      CREATE TABLE savings_transactions (
        id TEXT PRIMARY KEY NOT NULL,
        transaction_id TEXT NOT NULL UNIQUE REFERENCES transactions(id) ON DELETE CASCADE,
        goal_id TEXT REFERENCES savings_goals(id) ON DELETE SET NULL,
        direction TEXT NOT NULL CHECK (direction IN ('deposit','withdraw')),
        ${stamps}
      );
      CREATE TABLE app_settings (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL,
        ${stamps}
      );
      CREATE TABLE notification_logs (
        id TEXT PRIMARY KEY NOT NULL,
        dedupe_key TEXT NOT NULL UNIQUE,
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        ${stamps}
      );
      CREATE INDEX idx_tx_date ON transactions(date);
      CREATE INDEX idx_tx_period_type ON transactions(period, type);
      CREATE INDEX idx_tx_category_period ON transactions(category_id, period);
      CREATE INDEX idx_alloc_category ON budget_allocations(category_id);
      CREATE INDEX idx_savings_goal ON savings_transactions(goal_id);
    `);
    await seedCategories(db);
  },
  async (db) => {
    await db.execAsync(`
      ALTER TABLE savings_transactions ADD COLUMN is_adjustment INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE categories ADD COLUMN is_daily INTEGER NOT NULL DEFAULT 0;
    `);
    await markDailyCategories(db);
  },
];

/** Also runs inside migration 1, so it may only name columns that exist there. */
export async function seedCategories(db: Db) {
  for (const [i, c] of DEFAULT_CATEGORIES.entries()) {
    await db.runAsync(
      `INSERT OR IGNORE INTO categories (id, name, icon, color, kind, is_default, sort_order)
       VALUES (?, ?, ?, ?, ?, 1, ?)`,
      [c.id, c.name, c.icon, c.color, c.kind, i],
    );
  }
}

/** Default categories that show a daily allowance. */
export async function markDailyCategories(db: Db) {
  await db.runAsync(`UPDATE categories SET is_daily = 1 WHERE id IN ('cat-makan', 'cat-transport', 'cat-kopi')`);
}

/** `target` is only passed by tests that need an older schema. */
export async function migrate(db: Db, target = MIGRATIONS.length) {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  for (let v = row?.user_version ?? 0; v < target; v++) {
    await db.withTransactionAsync(async () => {
      await MIGRATIONS[v](db);
      await db.execAsync(`PRAGMA user_version = ${v + 1}`);
    });
  }
}
