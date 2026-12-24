import { diffRows, outboxEntries, rebaseRows, type OutboxEntry, type RowDiff } from '@/core/outbox';
import type { BillRow, BudgetRow, CostTemplateRow, IouRow, TransactionRow } from '@/core/types';
import type { FinanceData } from '@/lib/finance-data';
import { localDb, type StoredAccount, type StoredBudgetCategory } from './db';

/** Everything the app keeps on the phone, in the shape stored in IndexedDB. */
export interface StoredData {
  accounts: StoredAccount[];
  transactions: TransactionRow[];
  budgets: BudgetRow[];
  budget_categories: StoredBudgetCategory[];
  ious: IouRow[];
  bills: BillRow[];
  cost_templates: CostTemplateRow[];
}

/** Fired on `window` after a change has been queued in the outbox. */
export const OUTBOX_EVENT = 'jeev:outbox';
const SEEDED = 'seeded';
const LEGACY_KEY = 'jeev.sample.v2';

const idOf = (row: { id: string }) => row.id;
const linkKey = (budgetId: string, categoryId: string) => `${budgetId}:${categoryId}`;
const keyOfLink = (row: StoredBudgetCategory) => row.key;

/** The app's data in storage form: accounts get their stack position from their order in the list. */
export function toStored(data: FinanceData): StoredData {
  return {
    accounts: data.accounts.map((account, sort_order) => ({ ...account, sort_order })),
    transactions: data.transactions,
    budgets: data.budgets,
    budget_categories: data.budgetCategories.map(link => ({ key: linkKey(link.budget_id, link.category_id), ...link })),
    ious: data.ious,
    bills: data.bills,
    cost_templates: data.costTemplates,
  };
}

/** The app's data from storage form: accounts come back in stack order. */
export function fromStored(stored: StoredData): FinanceData {
  return {
    accounts: [...stored.accounts].sort((a, b) => a.sort_order - b.sort_order).map(account => {
      const { sort_order, ...row } = account;
      void sort_order;
      return row;
    }),
    transactions: stored.transactions,
    budgets: stored.budgets,
    budgetCategories: stored.budget_categories.map(({ budget_id, category_id }) => ({ budget_id, category_id })),
    ious: stored.ious,
    bills: stored.bills,
    costTemplates: stored.cost_templates,
  };
}

/** The edits made on screen since `base`, put on top of what storage holds now. See `rebaseRows`. */
export function rebaseData(base: StoredData, current: FinanceData, stored: StoredData): FinanceData {
  const mine = toStored(current);
  return fromStored({
    accounts: rebaseRows(base.accounts, mine.accounts, stored.accounts, idOf),
    transactions: rebaseRows(base.transactions, mine.transactions, stored.transactions, idOf),
    budgets: rebaseRows(base.budgets, mine.budgets, stored.budgets, idOf),
    budget_categories: rebaseRows(base.budget_categories, mine.budget_categories, stored.budget_categories, keyOfLink),
    ious: rebaseRows(base.ious, mine.ious, stored.ious, idOf),
    bills: rebaseRows(base.bills, mine.bills, stored.bills, idOf),
    cost_templates: rebaseRows(base.cost_templates, mine.cost_templates, stored.cost_templates, idOf),
  });
}

/** Reads the whole working copy. */
export async function readStored(): Promise<StoredData> {
  const db = localDb();
  const [accounts, transactions, budgets, budget_categories, ious, bills, cost_templates] = await Promise.all([
    db.accounts.toArray(), db.transactions.toArray(), db.budgets.toArray(), db.budget_categories.toArray(), db.ious.toArray(), db.bills.toArray(), db.cost_templates.toArray(),
  ]);
  return { accounts, transactions, budgets, budget_categories, ious, bills, cost_templates };
}

/**
 * Loads the data for first paint. On the very first run it fills the database: from the old localStorage copy if there is
 * one, otherwise from `fallback()`. That starting data is not queued for sync, since it isn't a change the user made.
 */
export async function loadData(fallback: () => FinanceData): Promise<StoredData> {
  const db = localDb();
  const seeded = await db.meta.get(SEEDED);
  if (!seeded) {
    let initial: FinanceData | null = null;
    try {
      const raw = localStorage.getItem(LEGACY_KEY);
      if (raw) initial = JSON.parse(raw) as FinanceData;
    } catch { initial = null; }
    const stored = toStored(initial ?? fallback());
    await db.transaction('rw', [db.accounts, db.transactions, db.budgets, db.budget_categories, db.ious, db.bills, db.cost_templates, db.meta], async () => {
      await db.accounts.bulkPut(stored.accounts);
      await db.transactions.bulkPut(stored.transactions);
      await db.budgets.bulkPut(stored.budgets);
      await db.budget_categories.bulkPut(stored.budget_categories);
      await db.ious.bulkPut(stored.ious);
      await db.bills.bulkPut(stored.bills);
      await db.cost_templates.bulkPut(stored.cost_templates);
      await db.meta.put({ key: SEEDED, value: new Date().toISOString() });
    });
    try { localStorage.removeItem(LEGACY_KEY); } catch { /* storage may be unavailable */ }
    return stored;
  }
  return readStored();
}

/**
 * Saves what changed between two copies of the data, and queues each changed row in the outbox, in one transaction so a
 * row never changes without its entry. Returns the stored form of `next` to compare against on the following save.
 */
export async function saveChanges(prev: StoredData, next: FinanceData): Promise<StoredData> {
  const to = toStored(next);
  const db = localDb();
  const queuedAt = new Date().toISOString();
  const accounts = diffRows(prev.accounts, to.accounts, idOf);
  const transactions = diffRows(prev.transactions, to.transactions, idOf);
  const budgets = diffRows(prev.budgets, to.budgets, idOf);
  const links = diffRows(prev.budget_categories, to.budget_categories, keyOfLink);
  const ious = diffRows(prev.ious, to.ious, idOf);
  const bills = diffRows(prev.bills, to.bills, idOf);
  const costTemplates = diffRows(prev.cost_templates, to.cost_templates, idOf);
  const entries: OutboxEntry[] = [
    ...outboxEntries('accounts', accounts, idOf, queuedAt),
    ...outboxEntries('transactions', transactions, idOf, queuedAt),
    ...outboxEntries('budgets', budgets, idOf, queuedAt),
    ...outboxEntries('budget_categories', links, keyOfLink, queuedAt),
    ...outboxEntries('ious', ious, idOf, queuedAt),
    ...outboxEntries('bills', bills, idOf, queuedAt),
    ...outboxEntries('cost_templates', costTemplates, idOf, queuedAt),
  ];
  if (!entries.length) return to;

  const apply = async <T>(
    table: { bulkPut: (rows: T[]) => Promise<unknown>; bulkDelete: (keys: string[]) => Promise<void> },
    diff: RowDiff<T>,
  ) => {
    if (diff.upserts.length) await table.bulkPut(diff.upserts);
    if (diff.deletes.length) await table.bulkDelete(diff.deletes);
  };
  await db.transaction('rw', [db.accounts, db.transactions, db.budgets, db.budget_categories, db.ious, db.bills, db.cost_templates, db.outbox], async () => {
    await apply(db.accounts, accounts);
    await apply(db.transactions, transactions);
    await apply(db.budgets, budgets);
    await apply(db.budget_categories, links);
    await apply(db.ious, ious);
    await apply(db.bills, bills);
    await apply(db.cost_templates, costTemplates);
    await db.outbox.bulkPut(entries);
  });
  // Tells the sync there is something to send.
  window.dispatchEvent(new Event(OUTBOX_EVENT));
  return to;
}
