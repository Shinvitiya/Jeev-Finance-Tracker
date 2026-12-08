import assert from 'node:assert/strict';
import test from 'node:test';
import { groupByMonthAndDay } from '../../src/core/transaction-groups';

const at = (y: number, m: number, d: number, h = 12) => ({ occurred_at: new Date(y, m - 1, d, h).toISOString() });

test('groups newest-first transactions into months, then days', () => {
  const now = new Date(2026, 11, 8, 12);
  const items = [{ id: 'a', ...at(2026, 12, 8) }, { id: 'b', ...at(2026, 12, 8, 9) }, { id: 'c', ...at(2026, 12, 7) }, { id: 'd', ...at(2026, 11, 30) }, { id: 'e', ...at(2025, 12, 31) }];
  const months = groupByMonthAndDay(items, now);
  assert.deepEqual(months.map(m => m.label), ['December 2026', 'November 2026', 'December 2025']);
  assert.deepEqual(months[0].days.map(d => [d.label, d.items.map(i => i.id)]), [['Today', ['a', 'b']], ['Yesterday', ['c']]]);
  assert.equal(months[1].days[0].items[0].id, 'd');
});

test('no transactions means no groups', () => {
  assert.deepEqual(groupByMonthAndDay([]), []);
});
