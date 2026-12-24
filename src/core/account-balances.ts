import { accountChanges } from './summary';
import type { AccountRow, TransactionRow } from './types';

export type AccountBalance = {
  amountMinor: number | null;
  kind: 'reported' | 'estimated' | 'starting' | 'unknown';
  asOf: string | null;
};

/** A balance inferred from transactions is an estimate, never a live bank balance. */
export function accountBalance(account: AccountRow, confirmedChangeMinor = 0): AccountBalance {
  if (account.last_reported_balance_minor != null) {
    const amountMinor = account.last_reported_balance_minor + confirmedChangeMinor;
    if (!Number.isSafeInteger(amountMinor)) throw new Error('Account balance exceeds safe integer range');
    return { amountMinor, kind: confirmedChangeMinor === 0 ? 'reported' : 'estimated', asOf: account.balance_as_of };
  }
  if (account.starting_balance_minor == null) {
    return { amountMinor: null, kind: 'unknown', asOf: null };
  }
  // A credit account's reported number may represent debt or available credit.
  // Without that convention, transaction signs cannot safely adjust it.
  if (account.type === 'credit') {
    return { amountMinor: account.starting_balance_minor, kind: 'starting', asOf: null };
  }
  const amountMinor = account.starting_balance_minor + confirmedChangeMinor;
  if (!Number.isSafeInteger(amountMinor)) throw new Error('Account balance exceeds safe integer range');
  return { amountMinor, kind: 'estimated', asOf: null };
}

/** An account's balance after its transactions. Not for credit cards, whose debt `creditCardStatus` works out. */
export function accountBalanceNow(account: AccountRow, transactions: TransactionRow[]): AccountBalance {
  // A balance confirmed with the bank already includes everything up to that moment, so only later transactions adjust it.
  const since = account.last_reported_balance_minor != null ? account.balance_as_of : null;
  const counted = since ? transactions.filter(t => t.occurred_at > since) : transactions;
  return accountBalance(account, accountChanges(counted)[account.id] ?? 0);
}
