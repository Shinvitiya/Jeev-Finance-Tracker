import Dexie, { type EntityTable } from 'dexie';
import type { OutboxEntry } from '@/core/outbox';
import type { AccountRow, BillRow, BudgetRow, CostTemplateRow, IouRow, TransactionRow } from '@/core/types';

/** An account as stored on the phone: the row plus its place in the Wallet stack (0 is at the back). */
export type StoredAccount = AccountRow & { sort_order: number };
/** A budget's category link has no id of its own, so it gets one made from both ids. */
export type StoredBudgetCategory = { key: string; budget_id: string; category_id: string };
/** Small named values: the sync cursor, and whether the starting data has been put in. */
export interface MetaRecord { key: string; value: string }

/**
 * The working copy of the user's data, in the browser's IndexedDB. Screens read and write this, never the server, so the app
 * works offline. Every change is also queued in `outbox` for the sync to send later. Client-side only.
 */
export class JeevDatabase extends Dexie {
  accounts!: EntityTable<StoredAccount, 'id'>;
  transactions!: EntityTable<TransactionRow, 'id'>;
  budgets!: EntityTable<BudgetRow, 'id'>;
  budget_categories!: EntityTable<StoredBudgetCategory, 'key'>;
  ious!: EntityTable<IouRow, 'id'>;
  bills!: EntityTable<BillRow, 'id'>;
  cost_templates!: EntityTable<CostTemplateRow, 'id'>;
  outbox!: EntityTable<OutboxEntry, 'key'>;
  meta!: EntityTable<MetaRecord, 'key'>;

  constructor() {
    super('jeev');
    this.version(1).stores({
      accounts: 'id, sort_order',
      transactions: 'id, occurred_at, account_id',
      budgets: 'id',
      budget_categories: 'key',
      outbox: 'key, queuedAt',
      meta: 'key',
    });
    // Money owed and bills. Existing data is untouched; the new tables start empty.
    this.version(2).stores({ ious: 'id', bills: 'id' });
    // Cost templates. An older copy of the app skips any it is sent and still moves its cursor past them, so start the cursor
    // again and pull everything once more; rows that are already here are left as they are.
    this.version(3).stores({ cost_templates: 'id' }).upgrade(tx => tx.table('meta').delete('cursor'));
  }
}

let instance: JeevDatabase | null = null;

/** The one database connection. Made on first use so nothing touches IndexedDB during the server prerender. */
export function localDb(): JeevDatabase {
  instance ??= new JeevDatabase();
  return instance;
}
