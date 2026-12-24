import { formatLocalDate } from './local-date';
import { formatMoneyInput } from './money';
import { ownShare, splitOf } from './split';
import { tripOf } from './trips';
import type { AccountRow, CategoryRow, TransactionRow } from './types';

const HEADERS = ['Date', 'Time', 'Type', 'Merchant', 'Category', 'Account', 'To account', 'Amount', 'Currency', 'Status', 'Note', 'Trip', 'Your share'];

/** Quotes a field when it needs it. Text starting like a formula gets a leading quote mark, so a spreadsheet shows it instead of running it. */
function field(value: string, isText = true): string {
  const safe = isText && /^\s*[=+\-@]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** All transactions as CSV, newest first, with names in place of ids. Starts with a byte order mark so Excel reads Sinhala and Tamil. */
export function transactionsCsv(transactions: TransactionRow[], accounts: AccountRow[], categories: CategoryRow[]): string {
  const accountName = new Map(accounts.map(a => [a.id, a.name]));
  const categoryName = new Map(categories.map(c => [c.id, c.name]));
  const lines = [...transactions].sort((a, b) => b.occurred_at.localeCompare(a.occurred_at)).map(t => {
    const at = new Date(t.occurred_at);
    const time = `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;
    return [
      formatLocalDate(at), time, t.direction, field(t.merchant), field(categoryName.get(t.category_id ?? '') ?? ''),
      field(accountName.get(t.account_id ?? '') ?? ''), field(accountName.get(t.transfer_account_id ?? '') ?? ''),
      field(formatMoneyInput(t.amount_minor), false), t.currency, t.review_status === 'confirmed' ? 'confirmed' : 'to review', field(t.notes ?? ''), field(tripOf(t) ?? ''),
      splitOf(t) ? formatMoneyInput(ownShare(t)) : '',
    ].join(',');
  });
  return `\uFEFF${[HEADERS.join(','), ...lines].join('\r\n')}\r\n`;
}
