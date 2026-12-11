import { accountBalance } from '@/core/account-balances';
import { creditCardStatus } from '@/core/credit-card';
import { accountChanges } from '@/core/summary';
import type { AccountRow, TransactionRow } from '@/core/types';

export interface AccountDisplay {
  account: AccountRow;
  amountMinor: number | null;
  label: string;
  /** For credit cards: amount owed and remaining limit. */
  owedMinor?: number;
  availableMinor?: number | null;
}

/**
 * Balance shown for each account: estimated from transactions, or amount owed for credit cards. Money lent or borrowed (the Owed
 * list) is only a reminder and never touches a balance.
 */
export function accountDisplays(accounts: AccountRow[], transactions: TransactionRow[]): AccountDisplay[] {
  const allChanges = accountChanges(transactions);
  return accounts.map(account => {
    if (account.type === 'credit') {
      const status = creditCardStatus(account, transactions);
      return { account, amountMinor: status.pendingMinor, label: 'To pay', owedMinor: status.pendingMinor, availableMinor: status.availableMinor };
    }
    // A balance read from the bank already includes everything up to that moment, so only later transactions adjust it.
    const reportedAt = account.last_reported_balance_minor != null ? account.balance_as_of : null;
    const changes = reportedAt ? accountChanges(transactions.filter(t => t.occurred_at > reportedAt)) : allChanges;
    const balance = accountBalance(account, changes[account.id] ?? 0);
    const label = { reported: 'Last reported', estimated: 'Estimated', starting: 'Starting', unknown: 'Balance not set' }[balance.kind];
    return { account, amountMinor: balance.amountMinor, label };
  });
}
