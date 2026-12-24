import { monthBounds } from './dates';
import { MISC_CATEGORY_ID } from './summary';
import type { TransactionRow } from './types';

/** What a spending page is about: one category (null for spending without one) or one merchant. */
export type SpendScope = { categoryId: string | null } | { merchant: string };

const merchantKey = (name: string) => name.trim().toLowerCase();

/** What a transaction adds to spending, by the same rules as the month summary, so the figures always agree with Insights. */
export function spendMinor(t: TransactionRow, currency: string): number | null {
  if (t.review_status !== 'confirmed' || t.currency !== currency) return null;
  if (t.direction === 'expense') return t.amount_minor;
  if (t.direction === 'refund') return -t.amount_minor;
  return null;
}

function inScope(t: TransactionRow, scope: SpendScope): boolean {
  if ('merchant' in scope) return merchantKey(t.merchant) === merchantKey(scope.merchant);
  // Misc includes spending without a category, as in the month summary.
  return t.category_id === scope.categoryId || (scope.categoryId === MISC_CATEGORY_ID && t.category_id === null);
}

/** The month's expenses and refunds in the scope, newest first. */
export function scopeTransactions(transactions: TransactionRow[], scope: SpendScope, anchor: Date, currency = 'LKR'): TransactionRow[] {
  const { start, end } = monthBounds(anchor);
  return transactions
    .filter(t => t.occurred_at >= start && t.occurred_at < end && spendMinor(t, currency) !== null && inScope(t, scope))
    .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at));
}

export interface MonthSpend { year: number; month: number; amountMinor: number }

/** Net spending in the scope for each of the `count` months ending with the one containing `anchor`, oldest first. */
export function scopeByMonth(transactions: TransactionRow[], scope: SpendScope, anchor: Date, count = 6, currency = 'LKR'): MonthSpend[] {
  const months = Array.from({ length: count }, (_, i): MonthSpend => {
    const d = new Date(anchor.getFullYear(), anchor.getMonth() - (count - 1 - i), 1);
    return { year: d.getFullYear(), month: d.getMonth(), amountMinor: 0 };
  });
  const first = months[0].year * 12 + months[0].month;
  for (const t of transactions) {
    const amount = spendMinor(t, currency);
    if (amount === null || !inScope(t, scope)) continue;
    const d = new Date(t.occurred_at);
    const point = months[d.getFullYear() * 12 + d.getMonth() - first];
    if (point) point.amountMinor += amount;
  }
  return months;
}

export interface MerchantSpend { merchant: string; categoryId: string | null; amountMinor: number; count: number }

/** Where the most went in the month containing `anchor`, largest first. Names that differ only in capitals are one merchant. */
export function topMerchants(transactions: TransactionRow[], anchor: Date, limit = 5, currency = 'LKR'): MerchantSpend[] {
  const { start, end } = monthBounds(anchor);
  const byName = new Map<string, MerchantSpend>();
  for (const t of transactions) {
    if (t.occurred_at < start || t.occurred_at >= end) continue;
    const amount = spendMinor(t, currency);
    if (amount === null) continue;
    const key = merchantKey(t.merchant);
    const entry = byName.get(key) ?? { merchant: t.merchant, categoryId: t.category_id, amountMinor: 0, count: 0 };
    entry.amountMinor += amount;
    entry.categoryId ??= t.category_id;
    if (t.direction === 'expense') entry.count += 1;
    byName.set(key, entry);
  }
  return [...byName.values()].filter(m => m.amountMinor > 0).sort((a, b) => b.amountMinor - a.amountMinor || a.merchant.localeCompare(b.merchant)).slice(0, limit);
}

/** Days of a month that must have passed before its spending says anything about the rest of it. */
const FORECAST_AFTER_DAYS = 7;

/** What the current month comes to if spending carries on at the same rate. Null early in the month and on its last day. */
export function monthForecast(spentMinor: number, today: Date): number | null {
  const day = today.getDate();
  const days = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  if (day < FORECAST_AFTER_DAYS || day >= days || spentMinor <= 0) return null;
  return Math.round((spentMinor / day) * days);
}
