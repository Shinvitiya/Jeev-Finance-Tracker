import assert from 'node:assert/strict';
import test from 'node:test';
import type { AccountRow, TransactionRow } from '../../src/core/types';
import { accountDisplays } from '../../src/lib/balances';

const account = { id: 'a', type: 'savings', currency: 'LKR', starting_balance_minor: null, last_reported_balance_minor: 5069, balance_as_of: '2026-12-08T00:00:00.000Z', created_at: '2026-12-08T00:00:00.000Z', updated_at: '2026-12-08T00:00:00.000Z' } as AccountRow;
const tx = (id: string, occurred_at: string, amount_minor: number, direction: 'income' | 'expense'): TransactionRow =>
  ({ id, account_id: 'a', occurred_at, amount_minor, direction, currency: 'LKR', review_status: 'confirmed', transfer_account_id: null }) as TransactionRow;

test('a balance read from the bank is only adjusted by transactions after it was read', () => {
  const [shown] = accountDisplays([account], [tx('old', '2026-11-01T00:00:00.000Z', 100000, 'income'), tx('new', '2026-12-09T00:00:00.000Z', 1000, 'expense')]);
  assert.equal(shown.amountMinor, 4069);
});
