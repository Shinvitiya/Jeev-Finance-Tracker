import type { AccountRow, CreditCardStatus, TransactionRow } from './types';

/** Card purchases incur debt; a linked payment moves cash and reduces that debt. */
export function creditCardStatus(account: AccountRow, transactions: TransactionRow[]): CreditCardStatus {
  if (account.type !== 'credit') throw new Error('Account is not a credit card');
  const hasReport = account.last_reported_balance_minor != null;
  const baseline = hasReport ? account.last_reported_balance_minor! : account.starting_balance_minor ?? 0;
  const since = hasReport ? account.balance_as_of ?? account.updated_at : account.starting_balance_minor != null ? account.created_at : '';
  let outstandingMinor = baseline;
  for (const transaction of transactions) {
    if (transaction.review_status !== 'confirmed' || transaction.currency !== account.currency || transaction.occurred_at <= since) continue;
    if (transaction.account_id === account.id && transaction.direction === 'expense') outstandingMinor += transaction.amount_minor;
    else if (transaction.account_id === account.id && transaction.direction === 'refund') outstandingMinor -= transaction.amount_minor;
    else if (transaction.transfer_account_id === account.id && transaction.direction === 'transfer') outstandingMinor -= transaction.amount_minor;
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
