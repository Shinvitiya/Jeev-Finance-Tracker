import type { AccountRow, ReviewStatus } from './types';
import { canonicalBankName } from './bank-names';

export interface BankIdentifier {
  bank: string;
  currency: string;
  identifierKind: 'card' | 'bank_account' | null;
  lastFour: string | null;
}

/** Ambiguous suffixes never choose an arbitrary account. */
export function matchAccount(accounts: AccountRow[], alert: BankIdentifier): AccountRow | null {
  if (!alert.lastFour || !alert.identifierKind) return onlyAccountAtBank(accounts, alert);
  const matches = accounts.filter(account =>
    !account.is_archived && !!account.bank_name
    && canonicalBankName(account.bank_name).toLowerCase() === canonicalBankName(alert.bank).toLowerCase()
    // The digits identify the card. A foreign-currency purchase (USD) is still on the person's LKR card.
    && (account.currency === alert.currency || alert.currency !== 'LKR')
    && (alert.identifierKind === 'card' ? account.card_last_four : account.bank_account_last_four) === alert.lastFour
  );
  return matches.length === 1 ? matches[0] : null;
}

/** An alert that carries no digits, like People's Bank's, belongs to the bank's one account when there is exactly one. */
function onlyAccountAtBank(accounts: AccountRow[], alert: BankIdentifier): AccountRow | null {
  const matches = accounts.filter(account =>
    !account.is_archived && account.type !== 'credit' && account.type !== 'cash' && !!account.bank_name
    && canonicalBankName(account.bank_name).toLowerCase() === canonicalBankName(alert.bank).toLowerCase());
  return matches.length === 1 ? matches[0] : null;
}

export function bankAlertReviewStatus(alert: BankIdentifier & { autoConfirmEligible: boolean }, account: AccountRow | null): ReviewStatus {
  return alert.autoConfirmEligible && account ? 'confirmed' : 'needs_review';
}
