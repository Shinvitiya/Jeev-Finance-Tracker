import assert from 'node:assert/strict';
import test from 'node:test';
import { accountChanges, budgetProgress, monthSummary, periodPace, spendInRange, yearFlow } from '../../src/core/summary';
import type { BudgetRow, CategoryRow, TransactionRow } from '../../src/core/types';

const at = (y: number, m: number, d: number) => new Date(y, m, d, 12).toISOString();
const tx = (over: Partial<TransactionRow>): TransactionRow => ({
  id: Math.random().toString(36), account_id: null, amount_minor: 1000, currency: 'LKR', direction: 'expense',
  merchant: 'Test', description: null, category_id: 'system.groceries', occurred_at: at(2026, 11, 3),
  created_at: at(2026, 11, 3), updated_at: at(2026, 11, 3), source: 'manual', fingerprint: null,
  external_reference: null, review_status: 'confirmed', notes: null, tags_json: '[]', linked_transfer_id: null,
  transfer_account_id: null, recurring_id: null, bank_name: null, ...over,
});
const categories = [{ id: 'system.groceries', name: 'Groceries', color: '#8DAF8E' }] as CategoryRow[];

test('month summary nets refunds, skips unconfirmed and other months', () => {
  const s = monthSummary([
    tx({ amount_minor: 5000 }),
    tx({ amount_minor: 1000, direction: 'refund' }),
    tx({ amount_minor: 20000, direction: 'income', category_id: null }),
    tx({ amount_minor: 9999, review_status: 'needs_review' }),
    tx({ amount_minor: 7777, occurred_at: at(2026, 10, 30) }),
  ], categories, new Date(2026, 11, 15));
  assert.equal(s.expenseMinor, 5000);
  assert.equal(s.refundMinor, 1000);
  assert.equal(s.netSpendMinor, 4000);
  assert.equal(s.incomeMinor, 20000);
  assert.equal(s.reviewCount, 1);
  assert.equal(s.transactionCount, 4);
  assert.deepEqual(s.byCategory.map(c => [c.categoryName, c.amountMinor]), [['Groceries', 4000]]);
});

test('budget progress counts only scoped categories within the period', () => {
  const budget = { id: 'b', name: 'Food', limit_minor: 10000, currency: 'LKR', recurrence: 'monthly', start_date: at(2026, 0, 1), end_date: null } as BudgetRow;
  const p = budgetProgress(budget, ['system.groceries'], [
    tx({ amount_minor: 4000 }),
    tx({ amount_minor: 3000, category_id: 'system.dining' }),
  ], new Date(2026, 11, 15));
  assert.equal(p.spentMinor, 4000);
  assert.equal(p.remainingMinor, 6000);
  assert.equal(p.fraction, 0.4);
});

test('year flow groups by month', () => {
  const flow = yearFlow([tx({ amount_minor: 100 }), tx({ amount_minor: 300, direction: 'income' })], 2026);
  assert.deepEqual(flow[11], { month: 12, incomeMinor: 300, expenseMinor: 100 });
  assert.equal(flow.length, 12);
});

test('spend in a range counts only confirmed spending in it, with refunds taken off', () => {
  const txs = [
    tx({ amount_minor: 3000, occurred_at: at(2026, 10, 2) }),
    tx({ amount_minor: 4000, occurred_at: at(2026, 10, 8) }),
    tx({ amount_minor: 9000, occurred_at: at(2026, 10, 9) }),
    tx({ amount_minor: 500, direction: 'refund', occurred_at: at(2026, 10, 5) }),
    tx({ amount_minor: 7000, review_status: 'needs_review', occurred_at: at(2026, 10, 3) }),
    tx({ amount_minor: 1000, occurred_at: at(2026, 9, 31) }),
  ];
  const spend = (from: [number, number], until: [number, number]) => spendInRange(txs, { start: new Date(2026, ...from).toISOString(), end: new Date(2026, ...until).toISOString() });
  assert.equal(spend([10, 1], [10, 9]), 6500);
  assert.equal(spend([10, 1], [11, 1]), 15500);
  assert.equal(spend([10, 5], [10, 6]), 0);
});

test('a transfer takes money from one account and adds it to the other', () => {
  const changes = accountChanges([
    tx({ id: 'a', account_id: 'bank', transfer_account_id: 'cash', direction: 'transfer', amount_minor: 50000 }),
    tx({ id: 'b', account_id: 'bank', direction: 'income', amount_minor: 100000 }),
    tx({ id: 'c', account_id: 'bank', transfer_account_id: 'cash', direction: 'transfer', amount_minor: 20000, review_status: 'needs_review' }),
  ]);
  assert.deepEqual(changes, { bank: 50000, cash: 50000 });
});

test('the review count covers every item waiting, even from other months or in another currency', () => {
  const summary = monthSummary([
    tx({ id: 'a', review_status: 'needs_review' }),
    tx({ id: 'b', review_status: 'needs_review', occurred_at: at(2026, 9, 20) }),
    tx({ id: 'c', review_status: 'needs_review', currency: 'USD' }),
    tx({ id: 'd' }),
  ], categories, new Date(2026, 11, 8));
  assert.equal(summary.reviewCount, 3);
});

test('pace counts days of the budget\'s own period, not of the month', () => {
  const day = (y: number, m: number, d: number) => new Date(y, m, d).toISOString();
  // Monday 21 to Sunday 27 December, looked at on the Friday.
  assert.deepEqual(periodPace(day(2026, 11, 21), day(2026, 11, 28), new Date(2026, 11, 25, 9)), { day: 5, days: 7, fraction: 5 / 7 });
  assert.equal(periodPace(day(2026, 0, 1), day(2027, 0, 1), new Date(2026, 11, 31, 23)).fraction, 1);
  assert.equal(periodPace(day(2026, 11, 1), day(2027, 0, 1), new Date(2026, 11, 1)).day, 1);
});
