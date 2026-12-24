import { BANKS, canonicalBankName } from './bank-names';
import type { CardNetwork } from './card-networks';
import { formatMoneyInput, parseMoney } from './money';
import type { AccountRow, AccountType, TransactionRow } from './types';

/** What the add-account form collects, as typed. Amounts stay text so errors can point at the user's own input. */
export interface NewAccountInput {
  type: AccountType;
  name: string;
  bankName: string;
  lastFour: string;
  /** For a savings or current account, the debit card linked to it. Its alerts name the card, not the account. */
  cardLastFour?: string;
  cardNetwork: CardNetwork | null;
  /** For credit cards, the amount owed now; for everything else, the money in the account now. Blank means zero. */
  balance: string;
  creditLimit: string;
  makeDefault: boolean;
}

export type NewAccountResult = { ok: true; account: AccountRow } | { ok: false; error: string };

/** Whether an account of this type is held at a bank, so it has a bank name and a number. */
export function isBankAccount(type: AccountType): boolean {
  return type !== 'cash';
}

/** Whether accounts of this type are used through a card, so the form offers card networks. */
export function hasCard(type: AccountType): boolean {
  return type === 'debit' || type === 'credit' || type === 'savings' || type === 'current';
}

/** Savings and current accounts have an account number and can also have a debit card linked to them. */
export function canLinkCard(type: AccountType): boolean {
  return type === 'savings' || type === 'current';
}

/** Marker the bank picker uses for a bank that isn't in the list. */
export const OTHER_BANK = '__other';

/** The form's fields for an existing account, so editing starts from what was saved. */
export function accountToInput(account: AccountRow): NewAccountInput & { bankChoice: string } {
  const known = account.bank_name != null && BANKS.some(bank => bank.name === account.bank_name);
  return {
    type: account.type,
    name: account.name,
    bankChoice: known ? account.bank_name! : account.bank_name ? OTHER_BANK : '',
    bankName: known ? '' : account.bank_name ?? '',
    lastFour: canLinkCard(account.type) ? account.bank_account_last_four ?? (account.card_last_four ? '' : account.last_four ?? '') : account.last_four ?? '',
    cardLastFour: canLinkCard(account.type) ? account.card_last_four ?? '' : '',
    cardNetwork: account.card_network ?? null,
    balance: account.starting_balance_minor != null ? formatMoneyInput(account.starting_balance_minor) : '',
    creditLimit: account.credit_limit_minor != null ? formatMoneyInput(account.credit_limit_minor) : '',
    makeDefault: account.is_default === 1,
  };
}

/**
 * Checks the account form and builds the stored row. With `existing`, the result keeps that account's id, creation time,
 * reported balance and archived flag, and only the fields the form edits change.
 */
export function buildNewAccount(input: NewAccountInput, id: string, now: Date, existing?: AccountRow): NewAccountResult {
  const name = input.name.trim();
  if (!name) return { ok: false, error: 'Enter a name for the account' };

  const bankAccount = isBankAccount(input.type);
  const bank = bankAccount ? input.bankName.trim() : '';
  if (bankAccount && !bank) return { ok: false, error: 'Enter the bank' };

  const lastFour = bankAccount ? input.lastFour.trim() : '';
  if (lastFour && !/^\d{4}$/.test(lastFour)) return { ok: false, error: 'The last four digits must be 4 numbers' };

  const linkedCard = canLinkCard(input.type) ? (input.cardLastFour ?? '').trim() : '';
  if (linkedCard && !/^\d{4}$/.test(linkedCard)) return { ok: false, error: 'The card’s last four digits must be 4 numbers' };

  const balanceText = input.balance.trim();
  const balance = balanceText ? parseMoney(balanceText) : 0;
  if (balance == null || balance < 0) return { ok: false, error: 'Enter the balance as a number, like 25000.00' };

  const credit = input.type === 'credit';
  let limit: number | null = null;
  if (credit) {
    limit = parseMoney(input.creditLimit.trim());
    if (limit == null || limit <= 0) return { ok: false, error: 'Enter the card’s credit limit' };
  }

  // Credit and debit numbers are card numbers; savings and current numbers are the bank account's.
  const cardNumber = credit || input.type === 'debit';
  const stamp = now.toISOString();
  // A balance confirmed with the bank is money in an account or debt on a card, so it can't be carried from one to the other.
  const checked = existing && (existing.type === 'credit') === credit ? existing : undefined;
  return {
    ok: true,
    account: {
      id: existing?.id ?? id, name, type: input.type,
      bank_name: bank ? canonicalBankName(bank) : null,
      last_four: lastFour || linkedCard || null,
      card_last_four: cardNumber && lastFour ? lastFour : linkedCard || null,
      bank_account_last_four: !cardNumber && lastFour ? lastFour : null,
      card_network: hasCard(input.type) ? input.cardNetwork : null,
      currency: 'LKR',
      // For a credit card this is the debt, which the credit-card logic counts up from.
      starting_balance_minor: balance,
      credit_limit_minor: limit,
      last_reported_balance_minor: checked?.last_reported_balance_minor ?? null,
      balance_as_of: checked?.balance_as_of ?? null,
      balance_source: checked?.balance_source ?? null,
      is_archived: existing?.is_archived ?? 0, is_default: input.makeDefault ? 1 : 0,
      created_at: existing?.created_at ?? stamp, updated_at: stamp,
    },
  };
}

/**
 * Removes an account. Its transactions stay in the history but lose the account (they show as "No account"), and a
 * card payment that paid this card is kept without a card, so no amounts disappear from Insights.
 */
export function removeAccount(accounts: AccountRow[], transactions: TransactionRow[], id: string): { accounts: AccountRow[]; transactions: TransactionRow[]; detached: number } {
  let detached = 0;
  const kept = transactions.map(t => {
    if (t.account_id !== id && t.transfer_account_id !== id) return t;
    detached += 1;
    return { ...t, account_id: t.account_id === id ? null : t.account_id, transfer_account_id: t.transfer_account_id === id ? null : t.transfer_account_id };
  });
  return { accounts: accounts.filter(a => a.id !== id), transactions: kept, detached };
}
