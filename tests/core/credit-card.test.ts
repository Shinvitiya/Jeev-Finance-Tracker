import assert from 'node:assert/strict';
import test from 'node:test';
import { creditCardStatus } from '../../src/core/credit-card';
import type { AccountRow, TransactionRow } from '../../src/core/types';

const date = '2026-10-23T10:00:00.000Z';
const card: AccountRow = {
  id: 'card', name: 'Credit card', bank_name: 'Test Bank', type: 'credit',
  last_four: '1234', card_last_four: '1234', bank_account_last_four: null,
  currency: 'LKR', starting_balance_minor: 0, credit_limit_minor: 3_500_000,
  last_reported_balance_minor: null, balance_as_of: null, balance_source: null,
  is_archived: 0, is_default: 0, created_at: '2026-10-01T00:00:00.000Z', updated_at: '2026-10-01T00:00:00.000Z',
};

function transaction(id: string, direction: TransactionRow['direction'], amount: number, overrides: Partial<TransactionRow> = {}): TransactionRow {
  return {
    id, account_id: 'card', amount_minor: amount, currency: 'LKR', direction,
    merchant: 'Test', description: null, category_id: null, occurred_at: date,
    created_at: date, updated_at: date, source: 'manual', fingerprint: null,
    external_reference: null, review_status: 'confirmed', notes: null, tags_json: '[]',
    linked_transfer_id: null, transfer_account_id: null, recurring_id: null, bank_name: null,
    ...overrides,
  };
}

test('purchase incurs debt while a bank payment reduces it without another purchase', () => {
  const status = creditCardStatus(card, [
    transaction('purchase', 'expense', 2_000_000),
    transaction('payment', 'transfer', 1_000_000, { account_id: 'debit', transfer_account_id: 'card' }),
    transaction('refund', 'refund', 200_000),
    transaction('unconfirmed', 'expense', 400_000, { review_status: 'needs_review' }),
  ]);
  assert.equal(status.outstandingMinor, 800_000);
  assert.equal(status.pendingMinor, 800_000);
  assert.equal(status.availableMinor, 2_700_000);
});

test('reported debt is a snapshot; only later activity changes it', () => {
  const reported = { ...card, last_reported_balance_minor: 500_000, balance_as_of: '2026-10-22T00:00:00.000Z' };
  const status = creditCardStatus(reported, [
    transaction('old', 'expense', 900_000, { occurred_at: '2026-10-20T00:00:00.000Z' }),
    transaction('new', 'expense', 100_000),
  ]);
  assert.equal(status.outstandingMinor, 600_000);
  assert.equal(status.kind, 'reported');
});

test('an overpayment becomes a credit balance rather than pending debt', () => {
  const status = creditCardStatus(card, [transaction('payment', 'transfer', 100_000, { account_id: 'cash', transfer_account_id: 'card' })]);
  assert.equal(status.outstandingMinor, -100_000);
  assert.equal(status.pendingMinor, 0);
  assert.equal(status.availableMinor, 3_600_000);
});
