import { formatMoneyInput } from './money';
import { inRange, type DateRange } from './period';
import type { Direction, TransactionRow } from './types';

/**
 * Keyset ("cursor") pagination for the activity list, newest first.
 *
 * Rows are ordered by (occurred_at DESC, id DESC). A cursor is the sort key of the last row on a page, and the
 * next page is every row that sorts strictly after it. Unlike page numbers, this stays fast on large tables
 * (the database seeks straight to the key) and never skips or repeats rows when new transactions arrive.
 * The equivalent Postgres filter is:
 *   WHERE (occurred_at, id) < (:occurred_at, :id) ORDER BY occurred_at DESC, id DESC LIMIT :limit
 */

export type TransactionFilter = 'all' | 'review' | Direction;

export interface TransactionQuery {
  filter: TransactionFilter;
  /** Case-insensitive text matched against merchant, notes, amount, and whatever else the caller looks up (see `SearchText`). */
  search: string;
  /** Only transactions from this stretch of time; any time when left out. */
  range?: DateRange | null;
  /** Opaque cursor from the previous page, or null for the first page. */
  cursor: string | null;
  limit: number;
}

export interface TransactionPage {
  items: TransactionRow[];
  /** Pass back to get the next page; null when there are no more rows. */
  nextCursor: string | null;
}

interface CursorKey { occurredAt: string; id: string }

export function encodeCursor(row: Pick<TransactionRow, 'occurred_at' | 'id'>): string {
  return `${row.occurred_at}|${row.id}`;
}

export function decodeCursor(cursor: string | null): CursorKey | null {
  if (!cursor) return null;
  const split = cursor.indexOf('|');
  if (split <= 0 || split === cursor.length - 1) return null;
  return { occurredAt: cursor.slice(0, split), id: cursor.slice(split + 1) };
}

/** Newest first; ties on the timestamp break by id so the order is total and pages never overlap. */
export function compareNewestFirst(a: Pick<TransactionRow, 'occurred_at' | 'id'>, b: Pick<TransactionRow, 'occurred_at' | 'id'>): number {
  if (a.occurred_at !== b.occurred_at) return a.occurred_at < b.occurred_at ? 1 : -1;
  if (a.id === b.id) return 0;
  return a.id < b.id ? 1 : -1;
}

/** More text to find a transaction by, such as the names of its category and account, which the row holds only as ids. */
export type SearchText = (t: TransactionRow) => string;

/** Whether the search is an amount as shown on screen ("8,665.80", "8665") that this transaction's amount starts with. */
function matchesAmount(t: TransactionRow, text: string): boolean {
  const digits = text.replace(/,/g, '');
  return /^\d+(\.\d*)?$/.test(digits) && formatMoneyInput(t.amount_minor).startsWith(digits);
}

export function matchesQuery(t: TransactionRow, query: Pick<TransactionQuery, 'filter' | 'search' | 'range'>, extra?: SearchText): boolean {
  if (query.range && !inRange(t.occurred_at, query.range)) return false;
  const passesFilter = query.filter === 'all'
    || (query.filter === 'review' ? t.review_status === 'needs_review' : t.direction === query.filter);
  const text = query.search.trim().toLowerCase();
  return passesFilter && (!text || t.merchant.toLowerCase().includes(text) || (t.notes ?? '').toLowerCase().includes(text)
    || matchesAmount(t, text) || (extra?.(t).toLowerCase().includes(text) ?? false));
}

/** In-memory version of the paged query, used until the database is connected and by tests. */
export function pageTransactions(transactions: readonly TransactionRow[], query: TransactionQuery, extra?: SearchText): TransactionPage {
  const after = decodeCursor(query.cursor);
  const limit = Math.max(1, Math.floor(query.limit));
  const rows = transactions
    .filter(t => matchesQuery(t, query, extra))
    .filter(t => !after || compareNewestFirst(t, { occurred_at: after.occurredAt, id: after.id }) > 0)
    .sort(compareNewestFirst);
  const items = rows.slice(0, limit);
  return { items, nextCursor: rows.length > limit ? encodeCursor(items[items.length - 1]) : null };
}
