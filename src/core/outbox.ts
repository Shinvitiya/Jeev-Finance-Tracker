/** What changed in one table between two copies of it: rows to save, and the keys of rows that are gone. */
export interface RowDiff<T> {
  upserts: T[];
  deletes: string[];
}

/** JSON with object keys in a fixed order, so two rows with the same content compare equal however they were built. */
function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${stable(item)}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

/** Whether two rows have the same content, however their keys were ordered. */
export function sameRow(a: unknown, b: unknown): boolean {
  return stable(a) === stable(b);
}

/** Compares two copies of a table by row key: new or changed rows become upserts, rows missing from `next` become deletes. */
export function diffRows<T>(prev: readonly T[], next: readonly T[], keyOf: (row: T) => string): RowDiff<T> {
  const before = new Map(prev.map(row => [keyOf(row), stable(row)]));
  const upserts: T[] = [];
  const seen = new Set<string>();
  for (const row of next) {
    const key = keyOf(row);
    seen.add(key);
    if (before.get(key) !== stable(row)) upserts.push(row);
  }
  const deletes = [...before.keys()].filter(key => !seen.has(key));
  return { upserts, deletes };
}

export type SyncTable = 'accounts' | 'transactions' | 'budgets' | 'budget_categories' | 'ious' | 'bills' | 'cost_templates';

/** One pending change waiting to be sent to the server. There is at most one per row: a later change replaces an earlier one. */
export interface OutboxEntry {
  key: string;
  table: SyncTable;
  rowKey: string;
  op: 'upsert' | 'delete';
  queuedAt: string;
}

export function outboxKey(table: SyncTable, rowKey: string): string {
  return `${table}:${rowKey}`;
}

/**
 * The outbox entries for a table's diff. The entry only says which row changed and how; the row's contents are read when it
 * is sent, so a row edited three times offline is sent once, as it is now.
 */
export function outboxEntries<T>(table: SyncTable, diff: RowDiff<T>, keyOf: (row: T) => string, queuedAt: string): OutboxEntry[] {
  const upserts = diff.upserts.map((row): OutboxEntry => {
    const rowKey = keyOf(row);
    return { key: outboxKey(table, rowKey), table, rowKey, op: 'upsert', queuedAt };
  });
  const deletes = diff.deletes.map((rowKey): OutboxEntry => ({ key: outboxKey(table, rowKey), table, rowKey, op: 'delete', queuedAt }));
  return [...upserts, ...deletes];
}

/**
 * Puts the edits made on screen on top of a newer copy of a table. `base` is the copy the screen started from, `mine` is that
 * copy with the edits, and `theirs` is what storage holds now. Rows the person didn't touch come from `theirs`, so rows a sync
 * has just added or removed are kept that way.
 */
export function rebaseRows<T>(base: readonly T[], mine: readonly T[], theirs: readonly T[], keyOf: (row: T) => string): T[] {
  const { upserts, deletes } = diffRows(base, mine, keyOf);
  if (!upserts.length && !deletes.length) return [...theirs];
  const edited = new Map(upserts.map(row => [keyOf(row), row]));
  const gone = new Set(deletes);
  const known = new Set(theirs.map(keyOf));
  return [
    ...upserts.filter(row => !known.has(keyOf(row))),
    ...theirs.filter(row => !gone.has(keyOf(row))).map(row => edited.get(keyOf(row)) ?? row),
  ];
}
