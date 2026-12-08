import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { accountToInput, buildNewAccount, OTHER_BANK, removeAccount, type NewAccountInput } from '../../src/core/new-account';
import type { AccountRow, TransactionRow } from '../../src/core/types';

const NOW = new Date('2026-12-08T10:00:00.000Z');
const base: NewAccountInput = {
  type: 'savings', name: 'Savings', bankName: 'Sampath Bank', lastFour: '', cardNetwork: null,
  balance: '', creditLimit: '', makeDefault: false,
};

function build(over: Partial<NewAccountInput>) {
  return buildNewAccount({ ...base, ...over }, 'acc-1', NOW);
}

describe('buildNewAccount', () => {
  it('builds a savings account with its balance in minor units', () => {
    const result = build({ balance: '25,000.50', lastFour: '9876' });
    assert.ok(result.ok);
    assert.equal(result.account.starting_balance_minor, 2500050);
    assert.equal(result.account.bank_account_last_four, '9876');
    assert.equal(result.account.card_last_four, null);
    assert.equal(result.account.created_at, NOW.toISOString());
  });

  it('treats a blank balance as zero', () => {
    const result = build({});
    assert.ok(result.ok);
    assert.equal(result.account.starting_balance_minor, 0);
  });

  it('stores a credit card’s debt and limit, with the number as the card number', () => {
    const result = build({ type: 'credit', name: 'Visa', balance: '12000', creditLimit: '300000', lastFour: '4321', cardNetwork: 'visa' });
    assert.ok(result.ok);
    assert.equal(result.account.starting_balance_minor, 1200000);
    assert.equal(result.account.credit_limit_minor, 30000000);
    assert.equal(result.account.card_last_four, '4321');
    assert.equal(result.account.bank_account_last_four, null);
    assert.equal(result.account.card_network, 'visa');
  });

  it('needs a credit limit for credit cards', () => {
    assert.deepEqual(build({ type: 'credit', creditLimit: '' }), { ok: false, error: 'Enter the card’s credit limit' });
  });

  it('drops bank details for cash', () => {
    const result = build({ type: 'cash', name: 'Wallet', bankName: 'HNB', lastFour: '1234', cardNetwork: 'visa' });
    assert.ok(result.ok);
    assert.equal(result.account.bank_name, null);
    assert.equal(result.account.last_four, null);
    assert.equal(result.account.card_network, null);
  });

  it('uses the canonical bank name', () => {
    const result = build({ bankName: 'hnb' });
    assert.ok(result.ok);
    assert.equal(result.account.bank_name, 'Hatton National Bank');
  });

  it('rejects missing names and banks, bad digits and bad amounts', () => {
    assert.equal(build({ name: '  ' }).ok, false);
    assert.equal(build({ bankName: '' }).ok, false);
    assert.equal(build({ lastFour: '12a4' }).ok, false);
    assert.equal(build({ balance: 'lots' }).ok, false);
    assert.equal(build({ balance: '-5' }).ok, false);
  });
});

describe('editing an account', () => {
  const saved = (() => {
    const made = build({ type: 'credit', name: 'Visa', balance: '12000', creditLimit: '300000', lastFour: '4321', cardNetwork: 'visa', makeDefault: true });
    assert.ok(made.ok);
    return { ...made.account, last_reported_balance_minor: 555, balance_as_of: '2026-12-01T00:00:00.000Z', is_archived: 1 as const };
  })();

  it('fills the form from the saved account', () => {
    const input = accountToInput(saved);
    assert.equal(input.name, 'Visa');
    assert.equal(input.bankChoice, 'Sampath Bank');
    assert.equal(input.balance, '12000.00');
    assert.equal(input.creditLimit, '300000.00');
    assert.equal(input.makeDefault, true);
  });

  it('treats a bank outside the list as other', () => {
    const input = accountToInput({ ...saved, bank_name: 'Some Credit Union' });
    assert.equal(input.bankChoice, OTHER_BANK);
    assert.equal(input.bankName, 'Some Credit Union');
  });

  it('keeps identity, creation time and reported balance when saving an edit', () => {
    const input = accountToInput(saved);
    const result = buildNewAccount({ ...input, name: 'Renamed', bankName: 'Sampath Bank' }, 'ignored', new Date('2027-01-01T00:00:00.000Z'), saved);
    assert.ok(result.ok);
    assert.equal(result.account.id, saved.id);
    assert.equal(result.account.name, 'Renamed');
    assert.equal(result.account.created_at, saved.created_at);
    assert.equal(result.account.updated_at, '2027-01-01T00:00:00.000Z');
    assert.equal(result.account.last_reported_balance_minor, 555);
    assert.equal(result.account.is_archived, 1);
  });
});

describe('removeAccount', () => {
  const acc = (id: string) => ({ id } as AccountRow);
  const tx = (id: string, account_id: string | null, transfer_account_id: string | null = null) => ({ id, account_id, transfer_account_id } as TransactionRow);

  it('removes the account and detaches its transactions instead of deleting them', () => {
    const result = removeAccount([acc('a'), acc('b')], [tx('1', 'a'), tx('2', 'b', 'a'), tx('3', 'b')], 'a');
    assert.deepEqual(result.accounts.map(a => a.id), ['b']);
    assert.equal(result.transactions.length, 3);
    assert.equal(result.transactions[0].account_id, null);
    assert.equal(result.transactions[1].account_id, 'b');
    assert.equal(result.transactions[1].transfer_account_id, null);
    assert.equal(result.detached, 2);
  });
});

describe('linking a debit card to a savings account', () => {
  it('keeps the account number and the card number separately', () => {
    const result = build({ type: 'savings', bankName: 'Commercial Bank', lastFour: '7192', cardLastFour: '3879' });
    assert.ok(result.ok);
    assert.equal(result.account.bank_account_last_four, '7192');
    assert.equal(result.account.card_last_four, '3879');
    const input = accountToInput(result.account);
    assert.equal(input.lastFour, '7192');
    assert.equal(input.cardLastFour, '3879');
  });

  it('rejects a card number that is not 4 digits, and ignores it on other account types', () => {
    const bad = build({ type: 'savings', bankName: 'Commercial Bank', cardLastFour: '12' });
    assert.ok(!bad.ok);
    const credit = build({ type: 'credit', bankName: 'HNB', lastFour: '2503', creditLimit: '30000', cardLastFour: '9999' });
    assert.ok(credit.ok);
    assert.equal(credit.account.card_last_four, '2503');
  });
});
