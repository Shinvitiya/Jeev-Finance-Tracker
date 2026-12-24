import type { SyncTable } from './outbox';

export const SYNC_TABLES: readonly SyncTable[] = ['accounts', 'transactions', 'budgets', 'budget_categories', 'ious', 'bills', 'cost_templates'];

/** One change in a push. An upsert carries the whole row; a delete carries only the row's key. */
export interface PushChange {
  table: SyncTable;
  op: 'upsert' | 'delete';
  /** The row's key, as in the outbox (`budget_id:category_id` for budget category links). */
  key: string;
  row?: Record<string, unknown>;
  /** When the user made this change on the phone. The later change to a row wins. */
  updated_at: string;
}

export function isSyncTable(value: unknown): value is SyncTable {
  return typeof value === 'string' && (SYNC_TABLES as readonly string[]).includes(value);
}

/** Splits a budget category link's key back into its two ids. */
export function splitLinkKey(key: string): [string, string] | null {
  const at = key.indexOf(':');
  if (at <= 0 || at === key.length - 1) return null;
  return [key.slice(0, at), key.slice(at + 1)];
}

/** Keeps only the columns a client is allowed to set, so a push can never write `user_id`, `rev` or `deleted_at`. */
export function pickColumns(row: Record<string, unknown>, allowed: readonly string[]): Record<string, unknown> {
  const picked: Record<string, unknown> = {};
  for (const column of allowed) if (column in row) picked[column] = row[column];
  return picked;
}

/**
 * Whether a row pulled from the server should replace the phone's copy. A row the user has changed since the last sync
 * (still in the outbox) is kept: the push will send it, and the later edit wins there. Otherwise the newer edit wins.
 */
export function shouldApplyRemote(local: { updated_at?: string } | undefined, remote: { updated_at: string }, pending: boolean): boolean {
  if (pending) return false;
  if (!local?.updated_at) return true;
  return remote.updated_at >= local.updated_at;
}

/**
 * Cuts one page out of what each table has above the device's cursor. Each list must be sorted by `rev` and fetched with the
 * same limit. When a table filled its page there may be more, so the cursor stops at the earliest such table's last row and
 * rows past it wait for the next page; otherwise everything was fetched and the cursor moves to the highest `rev` seen.
 */
export function pagePull<R extends { rev: number }>(
  sets: Record<SyncTable, R[]>,
  since: number,
  limit: number,
): { sets: Record<SyncTable, R[]>; cursor: number; more: boolean } {
  const full = SYNC_TABLES.filter(table => sets[table].length >= limit);
  if (!full.length) {
    const highest = Math.max(since, ...SYNC_TABLES.map(table => sets[table].at(-1)?.rev ?? since));
    return { sets, cursor: highest, more: false };
  }
  const cursor = Math.min(...full.map(table => sets[table][sets[table].length - 1].rev));
  const cut = Object.fromEntries(SYNC_TABLES.map(table => [table, sets[table].filter(row => row.rev <= cursor)])) as Record<SyncTable, R[]>;
  return { sets: cut, cursor, more: true };
}
