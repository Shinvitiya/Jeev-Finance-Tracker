import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { monthBounds } from '../../src/core/dates';
import { monthForecast, scopeByMonth, scopeTransactions, topMerchants } from '../../src/core/spending-detail';
import { MISC_CATEGORY_ID, monthSummary } from '../../src/core/summary';
import { matchesQuery } from '../../src/core/transaction-pages';
import type { TransactionRow } from '../../src/core/types';
import { DEFAULT_CATEGORIES } from '../../src/lib/categories';

let n = 0;
const tx = (over: Partial<TransactionRow> & { on?: [number, number, number] }): TransactionRow => {
  const { on = [2026, 11, 3], ...rest } = over;
  const at = new Date(on[0], on[1], on[2], 12).toISOString();
  return {
    id: `t${n++}`, account_id: null, amount_minor: 1000, currency: 'LKR', direction: 'expense', merchant: 'Keells', description: null,
    category_id: 'groceries', occurred_at: at, created_at: at, updated_at: at, source: 'manual', fingerprint: null, external_reference: null,
    review_status: 'confirmed', notes: null, tags_json: '[]', linked_transfer_id: null, transfer_account_id: null, recurring_id: null, bank_name: null, ...rest,
  };
};
const december = new Date(2026, 11, 15);

describe('spending in one category or merchant', () => {
  const rows = [
    tx({ id: 'old', on: [2026, 11, 1] }), tx({ id: 'new', on: [2026, 11, 9], merchant: 'KEELLS ' }),
    tx({ id: 'refund', on: [2026, 11, 5], direction: 'refund', amount_minor: 300 }),
    tx({ id: 'november', on: [2026, 10, 20], amount_minor: 4000 }), tx({ id: 'review', review_status: 'needs_review' }),
    tx({ id: 'usd', currency: 'USD' }), tx({ id: 'income', direction: 'income' }), tx({ id: 'none', category_id: null, merchant: 'Kiosk' }),
  ];

  it('lists only what the month summary counts, newest first', () => {
    assert.deepEqual(scopeTransactions(rows, { categoryId: 'groceries' }, monthBounds(december)).map(t => t.id), ['new', 'refund', 'old']);
    assert.deepEqual(scopeTransactions(rows, { categoryId: null }, monthBounds(december)).map(t => t.id), ['none']);
    assert.deepEqual(scopeTransactions(rows, { merchant: 'keells' }, monthBounds(december)).map(t => t.id), ['new', 'refund', 'old']);
  });

  it('adds up each month with refunds taken off, across a new year', () => {
    assert.deepEqual(scopeByMonth(rows, { categoryId: 'groceries' }, december, 3).map(m => m.amountMinor), [0, 4000, 1700]);
    const january = scopeByMonth(rows, { categoryId: 'groceries' }, new Date(2027, 0, 5), 2);
    assert.deepEqual(january, [{ year: 2026, month: 11, amountMinor: 1700 }, { year: 2027, month: 0, amountMinor: 0 }]);
  });
});

describe('topMerchants', () => {
  it('groups by name and leaves out merchants that were fully refunded', () => {
    const top = topMerchants([
      tx({ merchant: 'Uber', amount_minor: 500 }), tx({ merchant: 'UBER', amount_minor: 700 }), tx({ merchant: 'Keells', amount_minor: 900 }),
      tx({ merchant: 'Daraz', amount_minor: 2000 }), tx({ merchant: 'Daraz', amount_minor: 2000, direction: 'refund' }),
    ], monthBounds(december));
    assert.deepEqual(top.map(m => [m.merchant, m.amountMinor, m.count]), [['Uber', 1200, 2], ['Keells', 900, 1]]);
  });
});

describe('monthForecast', () => {
  it('carries the daily rate to the end of the month', () => assert.equal(monthForecast(10_000, new Date(2026, 11, 10)), 31_000));
  it('says nothing too early, on the last day, or with no spending', () => {
    assert.equal(monthForecast(10_000, new Date(2026, 11, 6)), null);
    assert.equal(monthForecast(10_000, new Date(2026, 11, 31)), null);
    assert.equal(monthForecast(0, new Date(2026, 11, 15)), null);
  });
});

describe('Misc', () => {
  it('is one category, whether spending is marked Misc or has no category', () => {
    const rows = [tx({ category_id: MISC_CATEGORY_ID, amount_minor: 700 }), tx({ category_id: null, amount_minor: 50 })];
    const summary = monthSummary(rows, DEFAULT_CATEGORIES, december);
    assert.deepEqual(summary.byCategory.map(c => [c.categoryId, c.categoryName, c.amountMinor]), [[MISC_CATEGORY_ID, 'Misc', 750]]);
    assert.equal(scopeByMonth(rows, { categoryId: MISC_CATEGORY_ID }, december, 1)[0].amountMinor, 750);
    assert.equal(scopeTransactions(rows, { categoryId: MISC_CATEGORY_ID }, monthBounds(december)).length, 2);
  });
});

describe('searching transactions', () => {
  const find = (search: string, extra?: (t: TransactionRow) => string) => matchesQuery(tx({ amount_minor: 866580 }), { filter: 'all', search }, extra);
  it('finds an amount the way it is shown or typed', () => {
    assert.deepEqual(['8,665.80', '8665', '8665.8'].map(s => find(s)), [true, true, true]);
    assert.deepEqual(['665', '8665.81', '.'].map(s => find(s)), [false, false, false]);
  });
  it('finds text the caller looks up, like a category name', () => {
    assert.equal(find('grocer', () => 'Groceries'), true);
    assert.equal(find('grocer'), false);
  });
});
