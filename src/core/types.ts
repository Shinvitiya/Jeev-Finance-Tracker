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

export interface MonthSummary {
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
