import { randomUUID } from 'expo-crypto';
import { write, type Db } from '@/db/client';
import type { Category, CategoryKind } from '@/domain/types';

const SELECT = `SELECT id, name, icon, color, kind, is_default AS isDefault, archived, is_daily AS isDaily, sort_order AS sortOrder
  FROM categories`;

const map = (r: Category): Category => ({ ...r, isDefault: !!r.isDefault, archived: !!r.archived, isDaily: !!r.isDaily });

export async function listCategories(
  db: Db,
  { kind, includeArchived = false }: { kind?: CategoryKind; includeArchived?: boolean } = {},
): Promise<Category[]> {
  const where: string[] = [];
  const params: string[] = [];
  if (kind) { where.push('kind = ?'); params.push(kind); }
  if (!includeArchived) where.push('archived = 0');
  const rows = await db.getAllAsync<Category>(
    `${SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY sort_order, name`,
    params,
  );
  return rows.map(map);
}

export async function getCategory(db: Db, id: string): Promise<Category | null> {
  const row = await db.getFirstAsync<Category>(`${SELECT} WHERE id = ?`, [id]);
  return row ? map(row) : null;
}

export type CategoryInput = Pick<Category, 'name' | 'icon' | 'color' | 'kind'> & { isDaily?: boolean };

export function saveCategory(db: Db, input: CategoryInput, id?: string): Promise<string> {
  const name = input.name.trim();
  const isDaily = input.isDaily && input.kind === 'expense' ? 1 : 0;
  return write(db, async () => {
    if (!name) throw new Error('Nama kategori wajib diisi.');
    const clash = await db.getFirstAsync(
      'SELECT id FROM categories WHERE lower(name) = lower(?) AND kind = ? AND id <> ? AND archived = 0',
      [name, input.kind, id ?? ''],
    );
    if (clash) throw new Error('Kategori dengan nama itu sudah ada.');
    if (id) {
      // The kind is fixed after creation so existing history keeps its meaning.
      await db.runAsync(
        `UPDATE categories SET name = ?, icon = ?, color = ?, is_daily = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
         WHERE id = ?`,
        [name, input.icon, input.color, isDaily, id],
      );
      return id;
    }
    const newId = randomUUID();
    await db.runAsync(
      `INSERT INTO categories (id, name, icon, color, kind, is_daily, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM categories))`,
      [newId, name, input.icon, input.color, input.kind, isDaily],
    );
    return newId;
  });
}

export async function categoryUsage(db: Db, id: string) {
  const row = await db.getFirstAsync<{ transactions: number; allocations: number }>(
    `SELECT (SELECT COUNT(*) FROM transactions WHERE category_id = ?) AS transactions,
            (SELECT COUNT(*) FROM budget_allocations WHERE category_id = ?) AS allocations`,
    [id, id],
  );
  return { transactions: row?.transactions ?? 0, allocations: row?.allocations ?? 0 };
}

export function deleteCategory(db: Db, id: string) {
  return write(db, async () => {
    const usage = await categoryUsage(db, id);
    if (usage.transactions || usage.allocations) {
      throw new Error('Kategori masih dipakai. Arsipkan saja agar history tetap utuh.');
    }
    await db.runAsync('DELETE FROM categories WHERE id = ?', [id]);
  });
}

export function setCategoryArchived(db: Db, id: string, archived: boolean) {
  return write(db, async () => {
    await db.runAsync(
      `UPDATE categories SET archived = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`,
      [archived ? 1 : 0, id],
    );
  });
}
