import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { backupWorkbook, fromSnapshot, openBackup, restoreBackup } from '../../src/backup/finance-backup';
import { createWorkbook, parseWorkbook } from '../../src/backup/workbook';
import { transactionsCsv } from '../../src/core/transactions-csv';
import type { AccountRow, TransactionRow } from '../../src/core/types';
import { DEFAULT_CATEGORIES } from '../../src/lib/categories';
import { emptyFinanceData, type FinanceData } from '../../src/lib/finance-data';

const T = '2026-12-01T06:00:00.000Z';
const account = (over: Partial<AccountRow> = {}): AccountRow => ({
  id: 'a1', name: 'Daily', bank_name: 'HNB', type: 'savings', last_four: '1234', card_last_four: null, bank_account_last_four: '1234', card_network: 'visa', currency: 'LKR',
  starting_balance_minor: 100, credit_limit_minor: null, last_reported_balance_minor: null, balance_as_of: null, balance_source: null, is_archived: 0, is_default: 1, created_at: T, updated_at: T, ...over,
});
const tx = (over: Partial<TransactionRow> = {}): TransactionRow => ({
  id: 't1', account_id: 'a1', amount_minor: 125075, currency: 'LKR', direction: 'expense', merchant: 'Keells', description: null, category_id: 'system.groceries',
  occurred_at: T, created_at: T, updated_at: T, source: 'manual', fingerprint: null, external_reference: null, review_status: 'confirmed', notes: null, tags_json: '[]',
  linked_transfer_id: null, transfer_account_id: null, recurring_id: null, bank_name: null, ...over,
});
const full = (): FinanceData => ({
  accounts: [account()], transactions: [tx()],
  budgets: [{ id: 'b1', name: 'Food', limit_minor: 5000, currency: 'LKR', recurrence: 'monthly', start_date: '2026-12-01', end_date: null, is_active: 1, rollover: 0, created_at: T, updated_at: T }],
  budgetCategories: [{ budget_id: 'b1', category_id: 'system.groceries' }],
  ious: [{ id: 'i1', kind: 'lent', person: 'Sam', amount_minor: 700, currency: 'LKR', account_id: null, note: null, opened_at: T, due_date: null, payments_json: '[{"amount_minor":100}]', created_at: T, updated_at: T }],
  bills: [{ id: 'r1', name: 'Spotify', amount_minor: 74900, currency: 'LKR', account_id: 'a1', category_id: 'system.subscriptions', every_n: 1, unit: 'month', start_date: '2026-12-22', total_payments: null, paid_count: 0, ended_at: null, note: null, created_at: T, updated_at: T }],
  costTemplates: [{ id: 'c1', name: 'Gym', currency: 'LKR', account_id: 'a1', items_json: '[]', created_at: T, updated_at: T }],
});
const now = new Date('2026-12-25T10:00:00.000Z');

describe('backing up and restoring', () => {
  it('brings back everything, unchanged, from the file', () => {
    assert.deepEqual(openBackup(backupWorkbook(full(), DEFAULT_CATEGORIES, now), DEFAULT_CATEGORIES), { exportedAt: now.toISOString(), data: full() });
  });

  it('still backs up when a row points at something that is gone', () => {
    const data = { ...full(), accounts: [], transactions: [tx({ category_id: 'gone' })] };
    const { data: restored } = openBackup(backupWorkbook(data, DEFAULT_CATEGORIES, now), DEFAULT_CATEGORIES);
    assert.deepEqual([restored.transactions[0].account_id, restored.transactions[0].category_id, restored.bills[0].account_id], [null, null, null]);
  });

  it('opens a file from before bills, owed money and templates were included', () => {
    const { extra, ...older } = parseWorkbook(backupWorkbook(full(), DEFAULT_CATEGORIES, now));
    assert.equal(extra?.bills.length, 1);
    const { data } = openBackup(createWorkbook(older), DEFAULT_CATEGORIES);
    assert.deepEqual([data.transactions.length, data.bills.length, data.ious.length], [1, 0, 0]);
  });

  it('matches an unknown category by name and turns money kept as text into numbers', () => {
    const snapshot = parseWorkbook(backupWorkbook(full(), DEFAULT_CATEGORIES, now));
    snapshot.tables.categories.push({ ...snapshot.tables.categories[0], id: 'old-dining', name: 'Dining', type: 'expense' });
    Object.assign(snapshot.tables.transactions[0], { category_id: 'old-dining', amount_minor: '500' });
    const [row] = fromSnapshot(snapshot, DEFAULT_CATEGORIES).data.transactions;
    assert.deepEqual([row.category_id, row.amount_minor], ['system.dining', 500]);
  });

  it('adds only what is missing and never changes what is there', () => {
    const current: FinanceData = {
      ...emptyFinanceData(), accounts: [account({ id: 'a2', name: 'Newer' })],
      transactions: [tx({ merchant: 'Edited since' }), tx({ id: 'sms-here', fingerprint: 'f' })],
    };
    const backup = { ...full(), transactions: [tx(), tx({ id: 'sms-backup', fingerprint: 'f' }), tx({ id: 'lost' })] };
    const { data, counts } = restoreBackup(current, backup, now);
    assert.deepEqual(data.transactions.map(t => [t.id, t.merchant]), [['t1', 'Edited since'], ['sms-here', 'Keells'], ['lost', 'Keells']]);
    // Stamped now, so a row deleted since the backup wins over its deletion on the server.
    assert.equal(data.transactions[2].updated_at, now.toISOString());
    assert.deepEqual(data.accounts.map(a => [a.id, a.is_default]), [['a2', 1], ['a1', 0]]);
    assert.deepEqual(counts, { accounts: 1, transactions: 1, budgets: 1, ious: 1, bills: 1, costTemplates: 1 });
    assert.deepEqual(data.budgetCategories, full().budgetCategories);
    assert.equal(restoreBackup(data, backup, now).counts.transactions, 0);
  });
});

describe('transactionsCsv', () => {
  it('uses names, quotes commas and disarms formulas', () => {
    const csv = transactionsCsv([tx({ merchant: '=HYPERLINK("x")', notes: 'rice, dhal' })], [account()], DEFAULT_CATEGORIES);
    assert.ok(csv.startsWith('\uFEFFDate,Time,Type'));
    assert.match(csv, /expense,"'=HYPERLINK\(""x""\)",Groceries,Daily,,1250\.75,LKR,confirmed,"rice, dhal",,\r\n$/);
  });
});
