import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { suggestTransactions, type SuggestionQuery } from '../../src/core/suggestions';
import type { TransactionRow } from '../../src/core/types';

const tx = (merchant: string, amount_minor: number, over: Partial<TransactionRow> = {}): TransactionRow => ({
  id: merchant + Math.random(), merchant, amount_minor, currency: 'LKR', direction: 'expense', review_status: 'confirmed', notes: null,
  category_id: null, account_id: null, transfer_account_id: null, occurred_at: '2026-12-01T00:00:00.000Z', ...over,
} as TransactionRow);
const ask = (over: Partial<SuggestionQuery>): SuggestionQuery => ({ direction: 'expense', amountMinor: null, merchant: '', note: '', ...over });

describe('suggestTransactions', () => {
  it('offers nothing until something is typed', () => {
    assert.deepEqual(suggestTransactions([tx('Bus', 5500)], ask({})), []);
    assert.deepEqual(suggestTransactions([tx('Bus', 5500)], ask({ amountMinor: 0 })), []);
  });
  it('offers what that exact amount was spent on, with its note, category and account', () => {
    const list = suggestTransactions([tx('Bus', 5500, { notes: 'To the gym', category_id: 'c', account_id: 'a' }), tx('Tea', 5000)], ask({ amountMinor: 5500 }));
    assert.deepEqual(list, [{ merchant: 'Bus', note: 'To the gym', amountMinor: 5500, categoryId: 'c', accountId: 'a', uses: 1 }]);
  });
  it('puts the most used first, then the most recent, and joins repeats whatever their case', () => {
    const list = suggestTransactions([
      tx('Tea', 5500), tx('Bun', 5500, { occurred_at: '2026-12-05T00:00:00.000Z' }), tx('Bus', 5500), tx('bus', 5500, { occurred_at: '2026-12-02T00:00:00.000Z' }),
    ], ask({ amountMinor: 5500 }));
    assert.deepEqual(list.map(s => [s.merchant, s.uses]), [['bus', 2], ['Bun', 1], ['Tea', 1]]);
  });
  it('keeps the same name with different notes apart', () => {
    const list = suggestTransactions([tx('Bus', 5500, { notes: 'Gym' }), tx('Bus', 5500, { notes: 'Uni' })], ask({ amountMinor: 5500 }));
    assert.deepEqual(list.map(s => s.note).sort(), ['Gym', 'Uni']);
  });
  it('searches by name at the latest amount, with an exact amount first', () => {
    const past = [tx('Bus', 5500, { occurred_at: '2026-12-01T00:00:00.000Z' }), tx('Bus', 4500, { occurred_at: '2026-12-02T00:00:00.000Z' }), tx('Bus pass', 90000)];
    assert.deepEqual(suggestTransactions(past, ask({ merchant: 'bu' })).map(s => [s.merchant, s.amountMinor]), [['Bus', 4500], ['Bus pass', 90000]]);
    assert.deepEqual(suggestTransactions(past, ask({ merchant: 'bu', amountMinor: 90000 })).map(s => s.merchant), ['Bus pass', 'Bus']);
    assert.equal(suggestTransactions(past, ask({ merchant: 'bu', amountMinor: 5500 }))[0].amountMinor, 5500);
  });
  it('stops offering the one already filled in', () => {
    const past = [tx('Bus', 5500, { notes: 'Gym' }), tx('Bus', 5500, { notes: 'Uni' })];
    assert.deepEqual(suggestTransactions(past, ask({ amountMinor: 5500, merchant: 'Bus', note: 'Gym' })).map(s => s.note), ['Uni']);
  });
  it('leaves out other types, unreviewed ones, other currencies and card payments', () => {
    const past = [
      tx('Salary', 5500, { direction: 'income' }), tx('Raw', 5500, { review_status: 'needs_review' }),
      tx('Netflix', 5500, { currency: 'USD' }), tx('Card', 5500, { direction: 'transfer', transfer_account_id: 'x' }),
    ];
    assert.deepEqual(suggestTransactions(past, ask({ amountMinor: 5500 })), []);
    assert.deepEqual(suggestTransactions(past, ask({ amountMinor: 5500, direction: 'transfer' })), []);
    assert.deepEqual(suggestTransactions(past, ask({ amountMinor: 5500, direction: 'income' })).map(s => s.merchant), ['Salary']);
  });
});
