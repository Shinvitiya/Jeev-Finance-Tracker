import type { TransactionRow } from './types';

/**
 * A transaction waiting for review can be confirmed in one tap only when it already has an account. Without one it would
 * count toward no balance, so the person has to open it and choose the account first.
 */
export function canQuickConfirm(transaction: Pick<TransactionRow, 'review_status' | 'account_id'>): boolean {
  return transaction.review_status === 'needs_review' && transaction.account_id != null;
}

/** Marks one transaction as reviewed. It is stamped as changed, so the confirmation wins over older copies when it syncs. */
export function confirmTransaction(transactions: readonly TransactionRow[], id: string, now: string): TransactionRow[] {
  return transactions.map(t => (t.id === id && t.review_status === 'needs_review' ? { ...t, review_status: 'confirmed', updated_at: now } : t));
}
