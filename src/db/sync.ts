import { and, asc, eq, getTableColumns, gt, lte, sql } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';
import { isRowRefused } from '@/core/db-errors';
import type { SyncTable } from '@/core/outbox';
import { pagePull, pickColumns, splitLinkKey, SYNC_TABLES, type PushChange } from '@/core/sync';
import { db, schema } from './index';

const TABLES = {
  accounts: schema.accounts,
  transactions: schema.transactions,
  budgets: schema.budgets,
  budget_categories: schema.budgetCategories,
  ious: schema.ious,
  bills: schema.bills,
  cost_templates: schema.costTemplates,
} as const;

/** Columns the server owns. A push can't set them. */
const SERVER_OWNED = new Set(['user_id', 'rev', 'deleted_at']);
const DAY_MS = 24 * 60 * 60 * 1000;

export type ChangeResult = 'applied' | 'stale' | 'rejected';

/** A change's time, kept from running far ahead of the server's clock so one wrong phone clock can't pin a row forever. */
function clampStamp(value: string, now = Date.now()): string | null {
  const time = Date.parse(value);
  if (Number.isNaN(time)) return null;
  return new Date(Math.min(time, now + DAY_MS)).toISOString();
}

/**
 * Applies one change from the phone for one user. The later `updated_at` wins: an older change to a row that has since been
 * edited is `stale` and ignored. Anything malformed, or refused by the database (such as a second copy of the same SMS), is
 * `rejected` so the phone stops retrying it. Any other failure, such as the database being unreachable, is thrown: the phone
 * must keep the change and send it again, or the edit would be lost.
 */
export async function applyChange(userId: string, change: PushChange): Promise<ChangeResult> {
  const table = TABLES[change.table];
  const cols = getTableColumns(table) as unknown as Record<string, PgColumn>;
  const updatedAt = clampStamp(change.updated_at);
  if (!updatedAt) return 'rejected';
  const link = change.table === 'budget_categories' ? splitLinkKey(change.key) : null;
  if (change.table === 'budget_categories' && !link) return 'rejected';

  try {
    if (change.op === 'delete') {
      const keyMatch = link
        ? and(eq(cols.budget_id, link[0]), eq(cols.category_id, link[1]))
        : eq(cols.id, change.key);
      const rows = await db.update(table as typeof schema.accounts).set({ deleted_at: updatedAt, updated_at: updatedAt, rev: sql`nextval('sync_rev')` })
        .where(and(eq(cols.user_id, userId), keyMatch, lte(cols.updated_at, updatedAt))!).returning({ rev: cols.rev });
      return rows.length ? 'applied' : 'stale';
    }

    if (!change.row) return 'rejected';
    const allowed = Object.keys(cols).filter(column => !SERVER_OWNED.has(column));
    const fields = pickColumns(change.row, allowed);
    fields.updated_at = updatedAt;
    if (link) { fields.budget_id = link[0]; fields.category_id = link[1]; } else fields.id = change.key;
    const target = link ? [cols.user_id, cols.budget_id, cols.category_id] : [cols.user_id, cols.id];
    const rows = await db.insert(table as typeof schema.accounts)
      .values({ ...fields, user_id: userId, deleted_at: null } as never)
      .onConflictDoUpdate({
        target: target as never,
        set: { ...fields, deleted_at: null, rev: sql`nextval('sync_rev')` } as never,
        setWhere: sql`excluded.updated_at >= ${cols.updated_at}`,
      })
      .returning({ rev: cols.rev });
    return rows.length ? 'applied' : 'stale';
  } catch (error) {
    if (isRowRefused(error)) return 'rejected';
    throw error;
  }
}

export type PulledRow = Record<string, unknown> & { rev: number };

/** One page of everything this user has changed above the device's cursor, oldest first, without the `user_id` column. */
export async function pullChanges(userId: string, since: number, limit: number) {
  const entries = await Promise.all(SYNC_TABLES.map(async (name: SyncTable) => {
    const cols = getTableColumns(TABLES[name]) as unknown as Record<string, PgColumn>;
    const rows = await db.select().from(TABLES[name] as typeof schema.accounts)
      .where(and(eq(cols.user_id, userId), gt(cols.rev, since))!).orderBy(asc(cols.rev)).limit(limit);
    // Postgres hands timestamps back as `2026-01-01 00:00:00+00`; the phone compares ISO strings, so convert them here.
    const stamps = Object.entries(cols).filter(([, column]) => column.columnType === 'PgTimestampString').map(([column]) => column);
    return [name, rows.map(({ user_id, ...row }) => {
      void user_id;
      const out: Record<string, unknown> = { ...row };
      for (const column of stamps) if (typeof out[column] === 'string') out[column] = new Date(out[column] as string).toISOString();
      return out as PulledRow;
    })] as const;
  }));
  return pagePull(Object.fromEntries(entries) as Record<SyncTable, PulledRow[]>, since, limit);
}
