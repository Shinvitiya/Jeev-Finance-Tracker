import assert from 'node:assert/strict';
import test from 'node:test';
import { balanceGap, balanceSuspects, confirmBalance, forgetBalanceCheck, jeevFigure } from '../../src/core/balance-check';
import type { AccountRow, TransactionRow } from '../../src/core/types';

const bank = { id: 'a', type: 'savings', currency: 'LKR', starting_balance_minor: 100_000, last_reported_balance_minor: null, balance_as_of: null, balance_source: null, credit_limit_minor: null, created_at: '2026-12-01T00:00:00.000Z', updated_at: '2026-12-01T00:00:00.000Z' } as AccountRow;
const card = { ...bank, id: 'c', type: 'credit', starting_balance_minor: 0, credit_limit_minor: 1_000_000 } as AccountRow;
let n = 0;
const tx = (amount_minor: number, extra: Partial<TransactionRow> = {}): TransactionRow => ({
  id: `t${n++}`, account_id: 'a', transfer_account_id: null, amount_minor, direction: 'expense', merchant: `Shop ${n}`, currency: 'LKR',
  review_status: 'confirmed', source: 'manual', occurred_at: '2026-12-10T08:00:00.000Z', description: null, ...extra,
} as TransactionRow);
const suspects = (account: AccountRow, list: TransactionRow[], gap: number) => balanceSuspects(account, list, gap).map(s => [s.transaction.id, s.reason, s.explains]);

test('the difference is below zero when the bank has less, or a card has more debt', () => {
  const list = [tx(20_000), tx(5_000, { account_id: 'c' })];
  assert.equal(jeevFigure(bank, list), 80_000);
  assert.equal(balanceGap(bank, 75_000, 80_000), -5_000);
  assert.equal(jeevFigure(card, list), 5_000);
  assert.equal(balanceGap(card, 7_000, 5_000), -2_000);
  assert.ok(Object.is(balanceGap(card, 5_000, 5_000), 0));
  assert.equal(jeevFigure({ ...bank, starting_balance_minor: null }, list), null);
});

test('confirming a balance makes it the starting point, and later transactions still count', () => {
  const before = tx(20_000);
  const checked = confirmBalance(bank, [], 70_000, new Date('2026-12-11T00:00:00.000Z'));
  assert.equal(jeevFigure(checked, [before]), 70_000);
  assert.equal(jeevFigure(checked, [before, tx(1_000, { occurred_at: '2026-12-12T00:00:00.000Z' })]), 69_000);
  // One that was forgotten, added now with its own earlier date, is already in the bank's figure.
  assert.equal(jeevFigure(checked, [before, tx(10_000, { occurred_at: '2026-12-09T00:00:00.000Z' })]), 70_000);
  assert.equal(checked.starting_balance_minor, 100_000);
  assert.deepEqual({ ...forgetBalanceCheck(checked, new Date(bank.updated_at)) }, bank);
});

test('an entry dated later than the check is not counted twice', () => {
  const tonight = tx(3_000, { occurred_at: '2026-12-11T21:00:00.000Z' });
  const morning = new Date('2026-12-11T06:00:00.000Z');
  assert.equal(jeevFigure(confirmBalance(bank, [tonight], 70_000, morning), [tonight]), 70_000);
  const onCard = { ...tonight, account_id: 'c' };
  assert.equal(jeevFigure(confirmBalance(card, [onCard], 40_000, morning), [onCard]), 40_000);
});

test('a checked card counts purchases and payments made after it', () => {
  const checked = confirmBalance(card, [], 40_000, new Date('2026-12-11T00:00:00.000Z'));
  const later = '2026-12-12T00:00:00.000Z';
  assert.equal(jeevFigure(checked, [tx(9_000, { account_id: 'c' }), tx(3_000, { account_id: 'c', occurred_at: later }), tx(10_000, { direction: 'transfer', transfer_account_id: 'c', occurred_at: later })]), 33_000);
});

test('an entry waiting for review is suggested when counting it would help', () => {
  const waiting = tx(5_000, { review_status: 'needs_review' });
  const small = tx(1_000, { review_status: 'needs_review' });
  assert.deepEqual(suspects(bank, [small, waiting], -5_000), [[waiting.id, 'waiting', true], [small.id, 'waiting', false]]);
  assert.deepEqual(suspects(bank, [waiting], 5_000), []);
  assert.deepEqual(suspects(bank, [waiting], 0), []);
  const onCard = tx(5_000, { account_id: 'c', review_status: 'needs_review' });
  assert.deepEqual(suspects(card, [onCard], -5_000), [[onCard.id, 'waiting', true]]);
});

test('a payment logged twice is suggested once, and it is the one typed by hand', () => {
  const sms = tx(4_000, { merchant: 'KEELLS SUPER', source: 'sms' });
  const typed = tx(4_000, { merchant: 'Keells', occurred_at: '2026-12-10T19:00:00.000Z' });
  assert.deepEqual(suspects(bank, [sms, typed], 4_000), [[typed.id, 'double', true]]);
  assert.deepEqual(suspects(bank, [sms, typed], -4_000), []);
  // Two different shops, or the same fare a week apart, are not doubles.
  assert.deepEqual(suspects(bank, [tx(4_000), tx(4_000)], 6_000), []);
  assert.deepEqual(suspects(bank, [tx(100, { merchant: 'Bus' }), tx(100, { merchant: 'Bus', occurred_at: '2026-12-17T08:00:00.000Z' })], 900), []);
});

test('entries with no account, the wrong direction or exactly the amount are suggested only on an exact match', () => {
  const loose = tx(5_000, { account_id: null });
  assert.deepEqual(suspects(bank, [loose, tx(4_999, { account_id: null })], -5_000), [[loose.id, 'no-account', true]]);
  const wrongWay = tx(2_500);
  assert.deepEqual(suspects(bank, [wrongWay], 5_000), [[wrongWay.id, 'wrong-way', true]]);
  const extra = tx(5_000, { direction: 'income' });
  assert.deepEqual(suspects(bank, [extra], -5_000), [[extra.id, 'exact', true]]);
});

test('nothing from before the last check is suggested, and at most five are', () => {
  const checked = confirmBalance(bank, [], 70_000, new Date('2026-12-11T00:00:00.000Z'));
  assert.deepEqual(suspects(checked, [tx(5_000, { review_status: 'needs_review' })], -5_000), []);
  const many = Array.from({ length: 8 }, () => tx(100, { review_status: 'needs_review' }));
  assert.equal(balanceSuspects(bank, many, -5_000).length, 5);
});
