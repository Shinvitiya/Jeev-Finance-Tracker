import { accountBalance } from '@/core/account-balances';
import { creditCardStatus } from '@/core/credit-card';
import { iouAccountEvents } from '@/core/ious';
import { accountChanges } from '@/core/summary';
import type { AccountRow, IouRow, TransactionRow } from '@/core/types';

export interface AccountDisplay {
  account: AccountRow;
  amountMinor: number | null;
  label: string;
  /** For credit cards: amount owed and remaining limit. */
  owedMinor?: number;
  availableMinor?: number | null;
}

/**
 * Balance shown for each account: estimated from transactions and from money lent or borrowed (`ious`), or amount owed for
 * credit cards.
 */
export function accountDisplays(accounts: AccountRow[], transactions: TransactionRow[], ious: readonly IouRow[] = []): AccountDisplay[] {
  const allChanges = accountChanges(transactions);
  const events = iouAccountEvents(ious);
  return accounts.map(account => {
    if (account.type === 'credit') {
      const status = creditCardStatus(account, transactions);
      return { account, amountMinor: status.pendingMinor, label: 'To pay', owedMinor: status.pendingMinor, availableMinor: status.availableMinor };
    }
    // A balance read from the bank already includes everything up to that moment, so only later transactions adjust it.
    const reportedAt = account.last_reported_balance_minor != null ? account.balance_as_of : null;
    const changes = reportedAt ? accountChanges(transactions.filter(t => t.occurred_at > reportedAt)) : allChanges;
    const lending = events
      .filter(e => e.accountId === account.id && e.currency === account.currency && (!reportedAt || e.at > reportedAt))
      .reduce((total, e) => total + e.deltaMinor, 0);
    const balance = accountBalance(account, (changes[account.id] ?? 0) + lending);
    const label = { reported: 'Last reported', estimated: 'Estimated', starting: 'Starting', unknown: 'Balance not set' }[balance.kind];
    return { account, amountMinor: balance.amountMinor, label };
  });
}
