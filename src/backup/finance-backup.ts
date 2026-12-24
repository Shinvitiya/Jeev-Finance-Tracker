import type { AccountRow, BillRow, BudgetRow, CategoryRow, CostTemplateRow, IouRow, TransactionRow } from '@/core/types';
import type { FinanceData } from '@/lib/finance-data';
import { createWorkbook, EXTRA_TABLES, parseWorkbook, TABLES, type BackupRow, type WorkbookSnapshot } from './workbook';

const MONEY = ['amount_minor', 'limit_minor', 'starting_balance_minor', 'credit_limit_minor', 'last_reported_balance_minor'];

/** The row with every column of its table present, since rows saved by older versions can lack newer ones. */
function complete(row: object, columns: readonly string[]): BackupRow {
  return { ...Object.fromEntries(columns.map(column => [column, null])), ...Object.fromEntries(Object.entries(row).filter(([, value]) => value !== undefined)) };
}

/** Everything in the app as an Excel workbook. A link to something that no longer exists is left out, so it can't block a backup. */
export function backupWorkbook(data: FinanceData, categories: CategoryRow[], now: Date): Uint8Array {
  const accountIds = new Set(data.accounts.map(a => a.id));
  const categoryIds = new Set(categories.map(c => c.id));
  const budgetIds = new Set(data.budgets.map(b => b.id));
  const account = (id: string | null) => (id && accountIds.has(id) ? id : null);
  const category = (id: string | null) => (id && categoryIds.has(id) ? id : null);
  return createWorkbook({
    schemaVersion: 3,
    exportedAt: now.toISOString(),
    tables: {
      transactions: data.transactions.map(t => complete({ ...t, account_id: account(t.account_id), transfer_account_id: account(t.transfer_account_id), category_id: category(t.category_id) }, TABLES.transactions.columns)),
      accounts: data.accounts.map(a => complete(a, TABLES.accounts.columns)),
      categories: categories.map(c => complete(c, TABLES.categories.columns)),
      budgets: data.budgets.map(b => complete(b, TABLES.budgets.columns)),
      budget_categories: data.budgetCategories.filter(l => budgetIds.has(l.budget_id) && categoryIds.has(l.category_id)).map(l => ({ budget_id: l.budget_id, category_id: l.category_id })),
      merchant_rules: [], settings: [], backup_records: [],
    },
    extra: {
      ious: data.ious.map(i => complete({ ...i, account_id: account(i.account_id) }, EXTRA_TABLES.ious.columns)),
      bills: data.bills.map(b => complete({ ...b, account_id: account(b.account_id), category_id: category(b.category_id) }, EXTRA_TABLES.bills.columns)),
      cost_templates: data.costTemplates.map(t => complete({ ...t, account_id: account(t.account_id) }, EXTRA_TABLES.cost_templates.columns)),
    },
  });
}

/** Old backups can hold money as text. The app only works with whole numbers, so anything else is refused. */
function withNumbers(row: BackupRow): BackupRow {
  const out = { ...row };
  for (const column of MONEY) {
    if (typeof out[column] !== 'string') continue;
    const value = Number(out[column]);
    if (!Number.isSafeInteger(value)) throw new Error(`Invalid finance backup: ${column} is too large`);
    out[column] = value;
  }
  return out;
}

export interface OpenedBackup { exportedAt: string; data: FinanceData }

/** Reads a backup file into the app's own form. A category the app doesn't have is matched by name, or left empty. */
export function openBackup(bytes: Uint8Array, categories: CategoryRow[]): OpenedBackup {
  return fromSnapshot(parseWorkbook(bytes), categories);
}

export function fromSnapshot(snapshot: WorkbookSnapshot, categories: CategoryRow[]): OpenedBackup {
  const known = new Set(categories.map(c => c.id));
  const byName = new Map(categories.map(c => [`${c.type}|${c.name.toLowerCase()}`, c.id]));
  const mapped = new Map(snapshot.tables.categories.map(c => [String(c.id), byName.get(`${String(c.type)}|${String(c.name).toLowerCase()}`) ?? null]));
  const category = (id: unknown) => (typeof id !== 'string' ? null : known.has(id) ? id : mapped.get(id) ?? null);
  const rows = <T>(list: BackupRow[] = [], hasCategory = false) =>
    list.map(row => withNumbers(hasCategory ? { ...row, category_id: category(row.category_id) } : row)) as unknown as T[];
  const { tables, extra } = snapshot;
  const links = new Map(tables.budget_categories.flatMap(l => {
    const category_id = category(l.category_id);
    return category_id ? [[`${l.budget_id}:${category_id}`, { budget_id: String(l.budget_id), category_id }] as const] : [];
  }));
  return {
    exportedAt: snapshot.exportedAt,
    data: {
      accounts: rows<AccountRow>(tables.accounts), transactions: rows<TransactionRow>(tables.transactions, true),
      budgets: rows<BudgetRow>(tables.budgets), budgetCategories: [...links.values()],
      ious: rows<IouRow>(extra?.ious), bills: rows<BillRow>(extra?.bills, true), costTemplates: rows<CostTemplateRow>(extra?.cost_templates),
    },
  };
}

type Table = 'accounts' | 'transactions' | 'budgets' | 'ious' | 'bills' | 'costTemplates';
export type RestoreCounts = Record<Table, number>;

/**
 * The rows of `backup` that are not in `current`. Only these are brought back: a restore never changes or removes what is
 * already there. They are stamped with the restore's time, because one deleted earlier would otherwise look older than its
 * deletion and the server would drop it again.
 */
function missing<T extends { id: string; updated_at: string }>(current: T[], backup: T[], stamp: string): T[] {
  const have = new Set(current.map(row => row.id));
  return backup.filter(row => !have.has(row.id)).map(row => ({ ...row, updated_at: stamp }));
}

export function restoreBackup(current: FinanceData, backup: FinanceData, now: Date): { data: FinanceData; counts: RestoreCounts } {
  const stamp = now.toISOString();
  const hasDefault = current.accounts.some(a => a.is_default);
  const accounts = missing(current.accounts, backup.accounts, stamp).map(a => (hasDefault ? { ...a, is_default: 0 } : a));
  const messages = new Set(current.transactions.map(t => t.fingerprint).filter(Boolean));
  // The same bank message can already be here under another id.
  const transactions = missing(current.transactions, backup.transactions, stamp).filter(t => !t.fingerprint || !messages.has(t.fingerprint));
  const budgets = missing(current.budgets, backup.budgets, stamp);
  const ious = missing(current.ious, backup.ious, stamp);
  const bills = missing(current.bills, backup.bills, stamp);
  const costTemplates = missing(current.costTemplates, backup.costTemplates, stamp);
  const added = new Set(budgets.map(b => b.id));
  return {
    data: {
      accounts: [...current.accounts, ...accounts], transactions: [...current.transactions, ...transactions], budgets: [...current.budgets, ...budgets],
      budgetCategories: [...current.budgetCategories, ...backup.budgetCategories.filter(l => added.has(l.budget_id))],
      ious: [...current.ious, ...ious], bills: [...current.bills, ...bills], costTemplates: [...current.costTemplates, ...costTemplates],
    },
    counts: { accounts: accounts.length, transactions: transactions.length, budgets: budgets.length, ious: ious.length, bills: bills.length, costTemplates: costTemplates.length },
  };
}
