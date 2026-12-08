import assert from 'node:assert/strict';
import test from 'node:test';
import { bankAlertReviewStatus, matchAccount } from '../../src/core/account-match';
import type { AccountRow } from '../../src/core/types';

const account: AccountRow = {
  id: 'one', name: 'Daily', bank_name: 'Commercial Bank', type: 'savings',
  last_four: '1234', card_last_four: '1234', bank_account_last_four: '5678', currency: 'LKR',
  starting_balance_minor: null, credit_limit_minor: null, last_reported_balance_minor: null, balance_as_of: null,
  balance_source: null, is_archived: 0, is_default: 1,
  created_at: '2026-10-22T00:00:00.000Z', updated_at: '2026-10-22T00:00:00.000Z',
};

test('card and bank account suffixes resolve to the same account', () => {
  assert.equal(matchAccount([account], { bank: 'Commercial Bank', currency: 'LKR', identifierKind: 'card', lastFour: '1234' })?.id, 'one');
  assert.equal(matchAccount([account], { bank: 'Commercial Bank', currency: 'LKR', identifierKind: 'bank_account', lastFour: '5678' })?.id, 'one');
});

test('an HNB account name matches the full bank name in its card alert', () => {
  const hnb = { ...account, bank_name: 'HNB', card_last_four: '2503' };
  const alert = { bank: 'Hatton National Bank', currency: 'LKR', identifierKind: 'card' as const,
    lastFour: '2503', autoConfirmEligible: true };
  assert.equal(matchAccount([hnb], alert)?.id, 'one');
  assert.equal(bankAlertReviewStatus(alert, matchAccount([hnb], alert)), 'confirmed');
  assert.equal(matchAccount([hnb, { ...hnb, id: 'two', bank_name: 'Hatton National Bank' }], alert), null);
});

test('unknown and ambiguous suffixes are left unattached', () => {
  assert.equal(matchAccount([account], { bank: 'Commercial Bank', currency: 'LKR', identifierKind: 'bank_account', lastFour: '1234' }), null);
  assert.equal(matchAccount([account, { ...account, id: 'two' }], { bank: 'Commercial Bank', currency: 'LKR', identifierKind: 'card', lastFour: '1234' }), null);
});

test('the two known Commercial Bank forms confirm only with a unique account', () => {
  const cardAlert = { bank: 'Commercial Bank', currency: 'LKR', identifierKind: 'card' as const, lastFour: '1234', autoConfirmEligible: true };
  const bankAlert = { bank: 'Commercial Bank', currency: 'LKR', identifierKind: 'bank_account' as const, lastFour: '5678', autoConfirmEligible: true };
  assert.equal(bankAlertReviewStatus(cardAlert, matchAccount([account], cardAlert)), 'confirmed');
  assert.equal(bankAlertReviewStatus(bankAlert, matchAccount([account], bankAlert)), 'confirmed');
  assert.equal(bankAlertReviewStatus(cardAlert, matchAccount([account, { ...account, id: 'two' }], cardAlert)), 'needs_review');
  assert.equal(bankAlertReviewStatus({ ...bankAlert, autoConfirmEligible: false }, account), 'needs_review');
});

test('a USD purchase still matches the LKR account that holds the card', () => {
  assert.equal(matchAccount([account], { bank: 'Commercial Bank', currency: 'USD', identifierKind: 'card', lastFour: '1234' })?.id, 'one');
  assert.equal(matchAccount([{ ...account, currency: 'USD' }], { bank: 'Commercial Bank', currency: 'LKR', identifierKind: 'card', lastFour: '1234' }), null);
});

test('an alert with no digits belongs to the one account at that bank, never a guess between two', () => {
  const peoples = { ...account, id: 'p', bank_name: "People's Bank", card_last_four: null, bank_account_last_four: null };
  const alert = { bank: "People's Bank", currency: 'LKR', identifierKind: null, lastFour: null };
  assert.equal(matchAccount([account, peoples], alert)?.id, 'p');
  assert.equal(matchAccount([peoples, { ...peoples, id: 'q' }], alert), null);
  assert.equal(matchAccount([{ ...peoples, type: 'credit' }], alert), null);
});
