import type { AccountRow, BudgetRow, TransactionRow } from '@/core/types';

/** Everything the app keeps on the device. A new install starts with none of it. */
export interface FinanceData {
  accounts: AccountRow[];
  transactions: TransactionRow[];
  budgets: BudgetRow[];
  budgetCategories: { budget_id: string; category_id: string }[];
}

export function emptyFinanceData(): FinanceData {
  return { accounts: [], transactions: [], budgets: [], budgetCategories: [] };
}
