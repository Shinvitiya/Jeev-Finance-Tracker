import type { AccountRow, CreditCardStatus, TransactionRow } from './types';

/** What a transaction adds to the debt on a card: purchases add, refunds and payments to the card take away, anything else is 0. */
export function debtChange(account: AccountRow, t: TransactionRow): number {
  if (t.account_id === account.id && t.direction === 'expense') return t.amount_minor;
  if (t.account_id === account.id && t.direction === 'refund') return -t.amount_minor;
  if (t.transfer_account_id === account.id && t.direction === 'transfer') return -t.amount_minor;
  return 0;
}

/** Card purchases incur debt; a linked payment moves cash and reduces that debt. */
export function creditCardStatus(account: AccountRow, transactions: TransactionRow[]): CreditCardStatus {
  if (account.type !== 'credit') throw new Error('Account is not a credit card');
  const hasReport = account.last_reported_balance_minor != null;
  const baseline = hasReport ? account.last_reported_balance_minor! : account.starting_balance_minor ?? 0;
  const since = hasReport ? account.balance_as_of ?? account.updated_at : account.starting_balance_minor != null ? account.created_at : '';
  let outstandingMinor = baseline;
  for (const transaction of transactions) {
    if (transaction.review_status !== 'confirmed' || transaction.currency !== account.currency || transaction.occurred_at <= since) continue;
    outstandingMinor += debtChange(account, transaction);
  }
  if (!Number.isSafeInteger(outstandingMinor)) throw new Error('Credit card balance exceeds safe integer range');
  return {
    accountId: account.id,
    outstandingMinor,
    pendingMinor: Math.max(0, outstandingMinor),
    creditLimitMinor: account.credit_limit_minor,
    availableMinor: account.credit_limit_minor == null ? null : account.credit_limit_minor - outstandingMinor,
    kind: hasReport ? 'reported' : 'estimated',
  };
}
