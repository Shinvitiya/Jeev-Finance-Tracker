import { sql } from 'drizzle-orm';
import { bigint, boolean, index, integer, pgSequence, pgTable, primaryKey, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';

/*
 * Server copy of the data, mirroring the row types in `src/core/types.ts`. The phone holds the working copy in IndexedDB and
 * syncs to these tables through route handlers; the browser never talks to the database. Every table is scoped by `user_id`
 * (the Neon Auth user), and every query must filter by it.
 *
 * Sync columns on each synced table:
 * - `id` is made on the phone (a UUID), so a change made offline keeps its identity when it reaches the server.
 * - `updated_at` is the client's last-edit time, used for last-write-wins when two devices edit the same row.
 * - `deleted_at` marks a deletion instead of removing the row, so the deletion reaches the other devices.
 * - `rev` comes from one server sequence and is bumped on every write. A device remembers the highest `rev` it has seen and
 *   pulls everything above it, which doesn't depend on any device's clock.
 */

/** Server-assigned change counter shared by all synced tables. Set with `nextval('sync_rev')` on each write. */
export const syncRev = pgSequence('sync_rev');

const stamp = (name: string) => timestamp(name, { withTimezone: true, mode: 'string' });
const money = (name: string) => bigint(name, { mode: 'number' });

const sync = {
  updated_at: stamp('updated_at').notNull(),
  deleted_at: stamp('deleted_at'),
  rev: bigint('rev', { mode: 'number' }).notNull().default(sql`nextval('sync_rev')`),
};

export const accounts = pgTable('accounts', {
  user_id: text('user_id').notNull(),
  id: text('id').notNull(),
  name: text('name').notNull(),
  bank_name: text('bank_name'),
  type: text('type').notNull(),
  last_four: text('last_four'),
  card_last_four: text('card_last_four'),
  bank_account_last_four: text('bank_account_last_four'),
  card_network: text('card_network'),
  currency: text('currency').notNull().default('LKR'),
  starting_balance_minor: money('starting_balance_minor'),
  credit_limit_minor: money('credit_limit_minor'),
  last_reported_balance_minor: money('last_reported_balance_minor'),
  balance_as_of: stamp('balance_as_of'),
  balance_source: text('balance_source'),
  is_archived: integer('is_archived').notNull().default(0),
  is_default: integer('is_default').notNull().default(0),
  /** Position in the Wallet stack: 0 is at the back, the highest in front. */
  sort_order: integer('sort_order').notNull().default(0),
  created_at: stamp('created_at').notNull(),
  ...sync,
}, t => [
  primaryKey({ columns: [t.user_id, t.id] }),
  index('accounts_user_rev').on(t.user_id, t.rev),
]);

export const transactions = pgTable('transactions', {
  user_id: text('user_id').notNull(),
  id: text('id').notNull(),
  account_id: text('account_id'),
  amount_minor: money('amount_minor').notNull(),
  currency: text('currency').notNull().default('LKR'),
  direction: text('direction').notNull(),
  merchant: text('merchant').notNull(),
  description: text('description'),
  category_id: text('category_id'),
  occurred_at: stamp('occurred_at').notNull(),
  created_at: stamp('created_at').notNull(),
  source: text('source').notNull().default('manual'),
  /** Identifies an SMS so the same one imported twice doesn't make two transactions. */
  fingerprint: text('fingerprint'),
  external_reference: text('external_reference'),
  review_status: text('review_status').notNull().default('confirmed'),
  notes: text('notes'),
  tags_json: text('tags_json').notNull().default('[]'),
  linked_transfer_id: text('linked_transfer_id'),
  transfer_account_id: text('transfer_account_id'),
  recurring_id: text('recurring_id'),
  bank_name: text('bank_name'),
  ...sync,
}, t => [
  primaryKey({ columns: [t.user_id, t.id] }),
  index('transactions_user_rev').on(t.user_id, t.rev),
  uniqueIndex('transactions_user_fingerprint').on(t.user_id, t.fingerprint).where(sql`${t.fingerprint} is not null and ${t.deleted_at} is null`),
]);

export const budgets = pgTable('budgets', {
  user_id: text('user_id').notNull(),
  id: text('id').notNull(),
  name: text('name').notNull(),
  limit_minor: money('limit_minor').notNull(),
  currency: text('currency').notNull().default('LKR'),
  recurrence: text('recurrence').notNull(),
  start_date: text('start_date').notNull(),
  end_date: text('end_date'),
  is_active: integer('is_active').notNull().default(1),
  rollover: integer('rollover').notNull().default(0),
  created_at: stamp('created_at').notNull(),
  ...sync,
}, t => [
  primaryKey({ columns: [t.user_id, t.id] }),
  index('budgets_user_rev').on(t.user_id, t.rev),
]);

export const budgetCategories = pgTable('budget_categories', {
  user_id: text('user_id').notNull(),
  budget_id: text('budget_id').notNull(),
  category_id: text('category_id').notNull(),
  ...sync,
}, t => [
  primaryKey({ columns: [t.user_id, t.budget_id, t.category_id] }),
  index('budget_categories_user_rev').on(t.user_id, t.rev),
]);

/** Money lent, borrowed or still owed by a client. Repayments are kept in `payments_json`, so a part-payment history syncs with its row. */
export const ious = pgTable('ious', {
  user_id: text('user_id').notNull(),
  id: text('id').notNull(),
  kind: text('kind').notNull(),
  person: text('person').notNull(),
  amount_minor: money('amount_minor').notNull(),
  currency: text('currency').notNull().default('LKR'),
  account_id: text('account_id'),
  note: text('note'),
  opened_at: stamp('opened_at').notNull(),
  /** A calendar date (`YYYY-MM-DD`), not an instant. */
  due_date: text('due_date'),
  payments_json: text('payments_json').notNull().default('[]'),
  created_at: stamp('created_at').notNull(),
  ...sync,
}, t => [
  primaryKey({ columns: [t.user_id, t.id] }),
  index('ious_user_rev').on(t.user_id, t.rev),
]);

/** Subscriptions and fixed runs of instalments. `total_payments` is null for one that carries on until ended. */
export const bills = pgTable('bills', {
  user_id: text('user_id').notNull(),
  id: text('id').notNull(),
  name: text('name').notNull(),
  amount_minor: money('amount_minor').notNull(),
  currency: text('currency').notNull().default('LKR'),
  account_id: text('account_id'),
  category_id: text('category_id'),
  every_n: integer('every_n').notNull().default(1),
  unit: text('unit').notNull(),
  /** A calendar date (`YYYY-MM-DD`): the first payment. Later due dates are counted from it. */
  start_date: text('start_date').notNull(),
  total_payments: integer('total_payments'),
  paid_count: integer('paid_count').notNull().default(0),
  ended_at: stamp('ended_at'),
  note: text('note'),
  created_at: stamp('created_at').notNull(),
  ...sync,
}, t => [
  primaryKey({ columns: [t.user_id, t.id] }),
  index('bills_user_rev').on(t.user_id, t.rev),
]);

/** Expenses often logged together. They are kept in `items_json`, so a template syncs as one row. */
export const costTemplates = pgTable('cost_templates', {
  user_id: text('user_id').notNull(),
  id: text('id').notNull(),
  name: text('name').notNull(),
  currency: text('currency').notNull().default('LKR'),
  account_id: text('account_id'),
  items_json: text('items_json').notNull().default('[]'),
  created_at: stamp('created_at').notNull(),
  ...sync,
}, t => [
  primaryKey({ columns: [t.user_id, t.id] }),
  index('cost_templates_user_rev').on(t.user_id, t.rev),
]);

/**
 * Bank SMS posted by the iOS Shortcut, waiting for the phone to pick them up. The server parses each one into a
 * transaction row; the raw text is cleared once the phone has pulled the result, since it can hold card numbers and balances.
 */
export const smsInbox = pgTable('sms_inbox', {
  user_id: text('user_id').notNull(),
  id: text('id').notNull(),
  sender: text('sender'),
  body: text('body'),
  received_at: stamp('received_at').notNull(),
  /** `pending` until it has been turned into a transaction (or found to be a duplicate or not a bank SMS). */
  status: text('status').notNull().default('pending'),
  transaction_id: text('transaction_id'),
}, t => [primaryKey({ columns: [t.user_id, t.id] })]);

/** Secret tokens the iOS Shortcut sends with each SMS. Only a hash is kept, so a leaked database can't be used to post SMS. */
export const smsTokens = pgTable('sms_tokens', {
  user_id: text('user_id').notNull(),
  id: text('id').notNull(),
  token_hash: text('token_hash').notNull(),
  label: text('label'),
  created_at: stamp('created_at').notNull().default(sql`now()`),
  last_used_at: stamp('last_used_at'),
  revoked_at: stamp('revoked_at'),
}, t => [
  primaryKey({ columns: [t.user_id, t.id] }),
  uniqueIndex('sms_tokens_hash').on(t.token_hash),
]);

/** Per-user settings kept on the server only. The Gemini key is encrypted with a server secret and never sent back to the browser. */
export const userSettings = pgTable('user_settings', {
  user_id: text('user_id').primaryKey(),
  gemini_key_enc: text('gemini_key_enc'),
  gemini_key_hint: text('gemini_key_hint'),
  /** When merchants were last tidied, and the sync revision then: the next tidy only looks at transactions after it. */
  merchants_tidied_at: stamp('merchants_tidied_at'),
  merchants_tidied_rev: money('merchants_tidied_rev'),
  updated_at: stamp('updated_at').notNull().default(sql`now()`),
});

/** Settings for the whole app rather than one person, such as whether new people may sign up. A missing row means the default. */
export const appSettings = pgTable('app_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updated_at: stamp('updated_at').notNull().default(sql`now()`),
});

/** A merchant's tidied name, so each raw name is only sent to Gemini once. */
export const merchantAliases = pgTable('merchant_aliases', {
  user_id: text('user_id').notNull(),
  raw_key: text('raw_key').notNull(),
  clean_name: text('clean_name').notNull(),
  category_id: text('category_id'),
  domain: text('domain'),
  /** Which tidy rules produced this row, so improved rules can ask again about older answers. */
  version: integer('version').notNull().default(1),
  /** The person set this themselves on the Merchants page, so neither the directory nor Gemini may change it. */
  locked: boolean('locked').notNull().default(false),
  created_at: stamp('created_at').notNull().default(sql`now()`),
}, t => [primaryKey({ columns: [t.user_id, t.raw_key] })]);

/** An alert format the person taught Jeev from an example message. `pattern` is a regular expression with named groups. */
export const smsTemplates = pgTable('sms_templates', {
  user_id: text('user_id').notNull(),
  id: text('id').notNull(),
  bank: text('bank').notNull(),
  direction: text('direction').notNull(),
  currency: text('currency').notNull().default('LKR'),
  pattern: text('pattern').notNull(),
  sample: text('sample').notNull(),
  created_at: stamp('created_at').notNull().default(sql`now()`),
  deleted_at: stamp('deleted_at'),
}, t => [primaryKey({ columns: [t.user_id, t.id] })]);
