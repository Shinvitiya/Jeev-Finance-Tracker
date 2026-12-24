import type { CardNetwork } from './card-networks';

export type AccountType = 'savings' | 'current' | 'debit' | 'credit' | 'cash' | 'other';
export type Direction = 'expense' | 'income' | 'transfer' | 'refund' | 'adjustment';
export type TransactionSource = 'manual' | 'sms' | 'import';
export type ReviewStatus = 'confirmed' | 'needs_review';
export type BudgetRecurrence = 'weekly' | 'monthly' | 'yearly';
export type CategoryType = 'expense' | 'income' | 'transfer';

/** Database rows deliberately use SQLite column names to make backups lossless. */
export interface AccountRow {
  id: string;
  name: string;
  bank_name: string | null;
  type: AccountType;
  last_four: string | null;
  card_last_four: string | null;
  bank_account_last_four: string | null;
  /** Card scheme printed on the card, used to show its mark. Absent for cash and older records. */
  card_network?: CardNetwork | null;
  currency: string;
  starting_balance_minor: number | null;
  credit_limit_minor: number | null;
  last_reported_balance_minor: number | null;
  balance_as_of: string | null;
  balance_source: string | null;
  is_archived: number;
  is_default: number;
  created_at: string;
  updated_at: string;
}

export interface CategoryRow {
  id: string;
  name: string;
  icon: string;
  color: string;
  type: CategoryType;
  parent_id: string | null;
  is_system: number;
  is_archived: number;
  created_at: string;
  updated_at: string;
}

export interface TransactionRow {
  id: string;
  account_id: string | null;
  amount_minor: number;
  currency: string;
  direction: Direction;
  merchant: string;
  description: string | null;
  category_id: string | null;
  occurred_at: string;
  created_at: string;
  updated_at: string;
  source: TransactionSource;
  fingerprint: string | null;
  external_reference: string | null;
  review_status: ReviewStatus;
  notes: string | null;
  tags_json: string;
  linked_transfer_id: string | null;
  transfer_account_id: string | null;
  recurring_id: string | null;
  bank_name: string | null;
}

export interface BudgetRow {
  id: string;
  name: string;
  limit_minor: number;
  currency: string;
  recurrence: BudgetRecurrence;
  start_date: string;
  end_date: string | null;
  is_active: number;
  rollover: number;
  created_at: string;
  updated_at: string;
}

export interface BudgetCategoryRow { budget_id: string; category_id: string }

/** `lent`: someone owes you (a friend, or a client yet to pay). `borrowed`: you owe someone. */
export type IouKind = 'lent' | 'borrowed';

/** One repayment against an IOU. Kept inside the IOU row (as JSON) so a part-payment history syncs with it. */
export interface IouPayment {
  amount_minor: number;
  at: string;
  /** The account the money went into (lent) or came out of (borrowed). */
  account_id: string | null;
  /** The income transaction this payment created, when it was counted as income. Its balance effect comes from that transaction. */
  transaction_id: string | null;
}

/** Money lent to, or borrowed from, someone, or money a client still owes. Not income or spending until it is counted as such. */
export interface IouRow {
  id: string;
  kind: IouKind;
  person: string;
  amount_minor: number;
  currency: string;
  /** The account the money left (lent) or arrived in (borrowed). Null for money that never moved through an account yet. */
  account_id: string | null;
  note: string | null;
  opened_at: string;
  /** Local calendar date, `YYYY-MM-DD`. */
  due_date: string | null;
  payments_json: string;
  created_at: string;
  updated_at: string;
}

export type BillUnit = 'week' | 'month' | 'year';

/**
 * A subscription or a fixed run of instalments. It pays `amount_minor` every `every_n` `unit`s starting on `start_date`;
 * `total_payments` null means it carries on until ended, a number means it stops after that many payments.
 */
export interface BillRow {
  id: string;
  name: string;
  amount_minor: number;
  currency: string;
  account_id: string | null;
  category_id: string | null;
  every_n: number;
  unit: BillUnit;
  /** Local calendar date of the first payment, `YYYY-MM-DD`. Every later due date is counted from it. */
  start_date: string;
  total_payments: number | null;
  /** Payments marked paid so far. The next due date is the one after these. */
  paid_count: number;
  ended_at: string | null;
  note: string | null;
  created_at: string;
  updated_at: string;
}

/** One expense in a cost template. Kept inside the template row (as JSON) so the template syncs as a whole. */
export interface CostTemplateItem {
  merchant: string;
  amount_minor: number;
  category_id: string | null;
  note: string | null;
}

/** Expenses that are often logged together, such as the bus fares and snack of a trip to the gym. */
export interface CostTemplateRow {
  id: string;
  name: string;
  currency: string;
  /** The account the expenses are usually paid from. */
  account_id: string | null;
  items_json: string;
  created_at: string;
  updated_at: string;
}

export interface MerchantRuleRow {
  id: string;
  match_type: 'contains' | 'equals';
  pattern: string;
  normalized_merchant: string | null;
  category_id: string;
  account_id: string | null;
  priority: number;
  is_enabled: number;
  created_at: string;
  updated_at: string;
}

export interface SettingRow { key: string; value: string }

export interface BackupRecordRow {
  id: string;
  created_at: string;
  type: 'manual' | 'scheduled' | 'catch_up';
  destination: string | null;
  filename: string | null;
  schema_version: number;
  status: 'success' | 'failed';
  error: string | null;
}

export interface BackupSnapshot {
  schemaVersion: 3;
  exportedAt: string;
  accounts: AccountRow[];
  categories: CategoryRow[];
  transactions: TransactionRow[];
  budgets: BudgetRow[];
  budget_categories: BudgetCategoryRow[];
  merchant_rules: MerchantRuleRow[];
  settings: SettingRow[];
  backup_records: BackupRecordRow[];
}

export interface TransactionQuery {
  search?: string;
  accountId?: string;
  categoryId?: string;
  direction?: Direction;
  reviewStatus?: ReviewStatus;
  from?: string;
  to?: string;
  sort?: 'newest' | 'oldest' | 'largest';
  limit?: number;
  offset?: number;
}

export interface BudgetProgress {
  budget: BudgetRow;
  periodStart: string;
  periodEnd: string;
  spentMinor: number;
  remainingMinor: number;
  fraction: number;
}

export interface PeriodSummary {
  start: string;
  end: string;
  currency: string;
  incomeMinor: number;
  expenseMinor: number;
  refundMinor: number;
  netSpendMinor: number;
  transactionCount: number;
  reviewCount: number;
  byCategory: { categoryId: string | null; categoryName: string; amountMinor: number; color: string }[];
  dailySpend: { date: string; amountMinor: number }[];
  dailyFlow: { date: string; incomeMinor: number; expenseMinor: number }[];
}

export interface YearFlowPoint {
  month: number;
  incomeMinor: number;
  expenseMinor: number;
}

export interface CreditCardStatus {
  accountId: string;
  outstandingMinor: number;
  pendingMinor: number;
  creditLimitMinor: number | null;
  availableMinor: number | null;
  kind: 'reported' | 'estimated';
}
