import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeCursor, encodeCursor, pageTransactions } from '../../src/core/transaction-pages';
import type { TransactionRow } from '../../src/core/types';

const row = (id: string, occurred_at: string, over: Partial<TransactionRow> = {}): TransactionRow => ({
  id, account_id: null, amount_minor: 1000, currency: 'LKR', direction: 'expense', merchant: `Shop ${id}`,
  description: null, category_id: null, occurred_at, created_at: occurred_at, updated_at: occurred_at,
  source: 'manual', fingerprint: null, external_reference: null, review_status: 'confirmed', notes: null,
  tags_json: '[]', linked_transfer_id: null, transfer_account_id: null, recurring_id: null, bank_name: null, ...over,
});

// Seven rows, two pairs sharing a timestamp, deliberately out of order.
const rows = [
  row('a', '2026-12-01T10:00:00.000Z'),
  row('c', '2026-12-03T10:00:00.000Z'),
  row('b', '2026-12-03T10:00:00.000Z'),
  row('d', '2026-12-04T10:00:00.000Z', { direction: 'income' }),
  row('e', '2026-12-05T10:00:00.000Z', { review_status: 'needs_review', merchant: 'KAPRUKA ONLINE' }),
  row('g', '2026-12-06T10:00:00.000Z'),
  row('f', '2026-12-06T10:00:00.000Z', { notes: 'birthday gift' }),
];
const base = { filter: 'all' as const, search: '', cursor: null, limit: 3 };

test('walking every page returns each row once, newest first, with ties broken by id', () => {
  const seen: string[] = [];
  let cursor: string | null = null;
  let pages = 0;
  do {
    const page = pageTransactions(rows, { ...base, cursor });
    seen.push(...page.items.map(t => t.id));
    cursor = page.nextCursor;
    pages += 1;
  } while (cursor && pages < 10);
  assert.deepEqual(seen, ['g', 'f', 'e', 'd', 'c', 'b', 'a']);
  assert.equal(pages, 3);
});

test('last page has no next cursor, and an exact fit does not promise an empty page', () => {
  assert.equal(pageTransactions(rows, { ...base, limit: 7 }).nextCursor, null);
  assert.equal(pageTransactions(rows, { ...base, limit: 10 }).items.length, 7);
});

test('rows added after the first page do not shift later pages', () => {
  const first = pageTransactions(rows, base);
  const withNew = [...rows, row('z', '2026-12-07T10:00:00.000Z')];
  const second = pageTransactions(withNew, { ...base, cursor: first.nextCursor });
  assert.deepEqual(second.items.map(t => t.id), ['d', 'c', 'b']);
});

test('filters and search apply before paging', () => {
  assert.deepEqual(pageTransactions(rows, { ...base, filter: 'review' }).items.map(t => t.id), ['e']);
  assert.deepEqual(pageTransactions(rows, { ...base, filter: 'income' }).items.map(t => t.id), ['d']);
  assert.deepEqual(pageTransactions(rows, { ...base, search: 'kapruka' }).items.map(t => t.id), ['e']);
  assert.deepEqual(pageTransactions(rows, { ...base, search: 'GIFT' }).items.map(t => t.id), ['f']);
});

test('a date range applies on every page, with the end left out', () => {
  const range = { start: '2026-12-03T10:00:00.000Z', end: '2026-12-06T10:00:00.000Z' };
  const first = pageTransactions(rows, { ...base, range });
  assert.deepEqual(first.items.map(t => t.id), ['e', 'd', 'c']);
  assert.deepEqual(pageTransactions(rows, { ...base, range, cursor: first.nextCursor }).items.map(t => t.id), ['b']);
  assert.deepEqual(pageTransactions(rows, { ...base, range, filter: 'income' }).items.map(t => t.id), ['d']);
});

test('cursors round-trip, and malformed cursors start from the beginning', () => {
  assert.deepEqual(decodeCursor(encodeCursor(rows[0])), { occurredAt: rows[0].occurred_at, id: 'a' });
  assert.equal(decodeCursor('garbage'), null);
  assert.equal(decodeCursor(null), null);
  assert.deepEqual(pageTransactions(rows, { ...base, cursor: 'garbage' }).items.map(t => t.id), ['g', 'f', 'e']);
});
