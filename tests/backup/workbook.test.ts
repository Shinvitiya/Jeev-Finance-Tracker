import assert from 'node:assert/strict';
import { test } from 'node:test';
import { unzipSync, strFromU8 } from 'fflate';
import {
  createWorkbook,
  mergeSnapshots,
  parseWorkbook,
  previewWorkbook,
  TABLES,
  type BackupRow,
  type BackupTables,
  type TableName,
} from '../../src/backup/workbook';

function record(table: TableName, values: BackupRow): BackupRow {
  return Object.fromEntries((TABLES[table].columns as readonly string[]).map(column => [column, values[column] ?? null]));
}

function fixture(): { schemaVersion: 3; exportedAt: string; tables: BackupTables } {
  const tables = Object.fromEntries(Object.keys(TABLES).map(table => [table, []])) as unknown as BackupTables;
  tables.accounts.push(record('accounts', { id: 'account-1', name: 'Daily', bank_name: 'Test Bank', type: 'debit', last_four: '1234', card_last_four: '1234', bank_account_last_four: '5678', currency: 'LKR', starting_balance_minor: 1_234_567, last_reported_balance_minor: null, balance_as_of: null, balance_source: null, is_archived: 0, is_default: 1, created_at: '2026-10-22T00:00:00.000Z', updated_at: '2026-10-22T00:00:00.000Z' }));
  tables.categories.push(record('categories', { id: 'category-1', name: 'Dining', icon: 'fork.knife', color: '#CC5B42', type: 'expense', parent_id: null, is_system: 1, is_archived: 0, created_at: '2026-10-22T00:00:00.000Z', updated_at: '2026-10-22T00:00:00.000Z' }));
  tables.transactions.push(record('transactions', { id: 'transaction-1', account_id: 'account-1', amount_minor: 125_075, currency: 'LKR', direction: 'expense', merchant: '=SUM(1+1) 🥭', description: 'Café & <tea>', category_id: 'category-1', occurred_at: '2026-10-22T03:00:00.000Z', created_at: '2026-10-22T03:00:00.000Z', updated_at: '2026-10-22T03:00:00.000Z', source: 'manual', fingerprint: null, external_reference: null, review_status: 'confirmed', notes: 'කොළඹ', tags_json: '["meal"]', linked_transfer_id: null, recurring_id: null, bank_name: null }));
  tables.budgets.push(record('budgets', { id: 'budget-1', name: 'Meals', limit_minor: '9007199254740993', currency: 'LKR', recurrence: 'monthly', start_date: '2026-10-01', end_date: null, is_active: 1, rollover: 0, created_at: '2026-10-22T00:00:00.000Z', updated_at: '2026-10-22T00:00:00.000Z' }));
  tables.budget_categories.push(record('budget_categories', { budget_id: 'budget-1', category_id: 'category-1' }));
  tables.merchant_rules.push(record('merchant_rules', { id: 'rule-1', match_type: 'contains', pattern: 'cafe', normalized_merchant: 'Cafe', category_id: 'category-1', account_id: 'account-1', priority: 1, is_enabled: 1, created_at: '2026-10-22T00:00:00.000Z', updated_at: '2026-10-22T00:00:00.000Z' }));
  tables.settings.push(record('settings', { key: 'currency', value: 'LKR' }));
  tables.backup_records.push(record('backup_records', { id: 'backup-1', created_at: '2026-10-22T00:00:00.000Z', type: 'manual', destination: 'On My iPhone', filename: 'Finance-Backup-2026-10-22.xlsx', schema_version: 1, status: 'success', error: null }));
  return { schemaVersion: 3, exportedAt: '2026-10-22T03:00:00.000Z', tables };
}

test('creates a real XLSX with required sheets and lossless round trip', () => {
  const original = fixture();
  const bytes = createWorkbook(original);
  assert.equal(bytes[0], 0x50);
  assert.equal(bytes[1], 0x4b);
  const zip = unzipSync(bytes);
  assert.match(strFromU8(zip['xl/workbook.xml']), /name="Backup Metadata"/);
  assert.match(strFromU8(zip['xl/workbook.xml']), /name="Budget Categories"/);
  const transactionXml = strFromU8(zip['xl/worksheets/sheet1.xml']);
  assert.match(transactionXml, /&amp;/);
  assert.match(transactionXml, /&apos;=SUM\(1\+1\)/);
  const restored = parseWorkbook(bytes);
  assert.deepEqual(restored, original);
  assert.equal(restored.tables.accounts[0].bank_account_last_four, '5678');
  assert.equal(restored.tables.budgets[0].limit_minor, '9007199254740993');
  assert.equal(previewWorkbook(bytes).counts.transactions, 1);
});

test('rejects an incomplete or altered workbook before restore', () => {
  const bytes = createWorkbook(fixture());
  const altered = bytes.slice();
  const position = Math.floor(altered.length / 2);
  altered[position] ^= 0x80;
  assert.throws(() => parseWorkbook(altered), /Invalid finance backup/);
  assert.throws(() => parseWorkbook(new Uint8Array([0x50, 0x4b])), /Invalid finance backup/);
});

test('rejects unsupported versions, unsafe integers and dangling relationships', () => {
  const version = fixture() as { schemaVersion: number; exportedAt: string; tables: BackupTables };
  version.schemaVersion = 4;
  assert.throws(() => createWorkbook(version), /unsupported schema version/);
  const unsafe = fixture();
  unsafe.tables.transactions[0].amount_minor = Number.MAX_SAFE_INTEGER + 1;
  assert.throws(() => createWorkbook(unsafe), /unsafe numeric/);
  const missing = fixture();
  missing.tables.transactions[0].account_id = 'missing';
  assert.throws(() => createWorkbook(missing), /missing accounts/);
});

test('merges stable ids and deduplicates fingerprints without collapsing separate purchases', () => {
  const current = fixture();
  current.tables.transactions[0].fingerprint = 'same-alert';
  const incoming = fixture();
  incoming.tables.transactions[0].id = 'another-id';
  incoming.tables.transactions[0].fingerprint = 'same-alert';
  incoming.tables.transactions.push({ ...incoming.tables.transactions[0], id: 'distinct-purchase', fingerprint: 'different-alert' });
  const merged = mergeSnapshots(current, incoming);
  assert.equal(merged.tables.transactions.length, 2);
  assert.deepEqual(merged.tables.transactions.map(row => row.id).sort(), ['distinct-purchase', 'transaction-1']);
});

test('preserves credit limits and linked card payments in a backup', () => {
  const snapshot = fixture();
  snapshot.tables.accounts.push(record('accounts', {
    ...snapshot.tables.accounts[0], id: 'credit-card', name: 'Card', type: 'credit',
    starting_balance_minor: 0, credit_limit_minor: 3_500_000,
  }));
  snapshot.tables.transactions.push(record('transactions', {
    ...snapshot.tables.transactions[0], id: 'card-payment', direction: 'transfer',
    account_id: 'account-1', transfer_account_id: 'credit-card', amount_minor: 100_000,
    merchant: 'Credit card payment', category_id: null,
  }));
  const restored = parseWorkbook(createWorkbook(snapshot));
  assert.equal(restored.tables.accounts[1].credit_limit_minor, 3_500_000);
  assert.equal(restored.tables.transactions[1].transfer_account_id, 'credit-card');
});
