import { accountBalanceNow } from '@/core/account-balances';
import { creditCardStatus } from '@/core/credit-card';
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
  return accounts.map(account => {
    if (account.type === 'credit') {
      const status = creditCardStatus(account, transactions);
      return { account, amountMinor: status.pendingMinor, label: 'To pay', owedMinor: status.pendingMinor, availableMinor: status.availableMinor };
    }
    const balance = accountBalanceNow(account, transactions);
    const label = { reported: 'Checked balance', estimated: 'Estimated', starting: 'Starting', unknown: 'Balance not set' }[balance.kind];
    return { account, amountMinor: balance.amountMinor, label };
  });
}
