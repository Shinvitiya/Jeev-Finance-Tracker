import assert from 'node:assert/strict';
import test from 'node:test';
import { accountBalance } from '../../src/core/account-balances';
import type { AccountRow } from '../../src/core/types';

const base = {
  id: 'account', name: 'Everyday', bank_name: null, type: 'savings', last_four: null,
  card_last_four: null, bank_account_last_four: null,
  currency: 'LKR', starting_balance_minor: null, credit_limit_minor: null, last_reported_balance_minor: null,
  balance_as_of: null, balance_source: null, is_archived: 0, is_default: 1,
  created_at: '2026-10-01T00:00:00.000Z', updated_at: '2026-10-01T00:00:00.000Z',
} satisfies AccountRow;

test('reported balance is adjusted by confirmed activity after the snapshot', () => {
  const account = { ...base, starting_balance_minor: 10000, last_reported_balance_minor: 7800, balance_as_of: '2026-10-20T00:00:00.000Z' };
  assert.deepEqual(accountBalance(account, -2000), { amountMinor: 5800, kind: 'estimated', asOf: account.balance_as_of });
});

test('asset balance is clearly an estimate from opening balance and confirmed activity', () => {
  assert.deepEqual(accountBalance({ ...base, starting_balance_minor: 10000 }, -2500), { amountMinor: 7500, kind: 'estimated', asOf: null });
});

test('no opening or reported balance does not imply an account balance', () => {
  assert.deepEqual(accountBalance(base, 5000), { amountMinor: null, kind: 'unknown', asOf: null });
});

test('credit accounts do not infer a balance from ambiguous transaction signs', () => {
  assert.deepEqual(accountBalance({ ...base, type: 'credit', starting_balance_minor: 10000 }, -2500), { amountMinor: 10000, kind: 'starting', asOf: null });
});
