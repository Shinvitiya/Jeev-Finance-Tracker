import type { AccountRow, BillRow, BudgetRow, CostTemplateRow, IouRow, TransactionRow } from '@/core/types';

/** Everything the app keeps on the device. A new install starts with none of it. */
export interface FinanceData {
  accounts: AccountRow[];
  transactions: TransactionRow[];
  budgets: BudgetRow[];
  budgetCategories: { budget_id: string; category_id: string }[];
  /** Money lent, borrowed or still owed by a client. */
  ious: IouRow[];
  /** Subscriptions and instalment plans. */
  bills: BillRow[];
  /** Expenses often logged together. */
  costTemplates: CostTemplateRow[];
}

export function emptyFinanceData(): FinanceData {
  return { accounts: [], transactions: [], budgets: [], budgetCategories: [], ious: [], bills: [], costTemplates: [] };
}
