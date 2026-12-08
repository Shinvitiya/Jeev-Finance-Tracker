import assert from 'node:assert/strict';
import test from 'node:test';
import { canQuickConfirm, confirmTransaction } from '../../src/core/review';
import type { TransactionRow } from '../../src/core/types';

const row = (id: string, overrides: Partial<TransactionRow> = {}) => ({
  id, account_id: 'a1', review_status: 'needs_review', updated_at: '2026-01-01T00:00:00.000Z', ...overrides,
}) as TransactionRow;

test('only a transaction with an account can be confirmed in one tap', () => {
  assert.equal(canQuickConfirm(row('t1')), true);
  assert.equal(canQuickConfirm(row('t1', { account_id: null })), false);
  assert.equal(canQuickConfirm(row('t1', { review_status: 'confirmed' })), false);
});

test('confirming changes only that transaction and stamps it as updated', () => {
  const list = [row('t1'), row('t2')];
  const next = confirmTransaction(list, 't1', '2026-02-02T00:00:00.000Z');
  assert.equal(next[0].review_status, 'confirmed');
  assert.equal(next[0].updated_at, '2026-02-02T00:00:00.000Z');
  assert.equal(next[1], list[1]);
  assert.equal(list[0].review_status, 'needs_review');
});

test('confirming an already confirmed transaction leaves it untouched', () => {
  const confirmed = row('t1', { review_status: 'confirmed' });
  assert.equal(confirmTransaction([confirmed], 't1', '2026-02-02T00:00:00.000Z')[0], confirmed);
});
