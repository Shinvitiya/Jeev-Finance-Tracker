import { budgetPeriod, monthBounds } from './dates';
import type { BudgetProgress, BudgetRow, CategoryRow, MonthSummary, TransactionRow, YearFlowPoint } from './types';

/** The category shown as "Misc". Spending with no category at all is counted under it, so the two aren't listed apart. */
export const MISC_CATEGORY_ID = 'system.uncategorized';

/** Spending effect of a transaction: expenses add, refunds subtract, everything else is ignored. */
function spendMinor(t: TransactionRow): number {
  if (t.direction === 'expense') return t.amount_minor;
  if (t.direction === 'refund') return -t.amount_minor;
  return 0;
}

/** Local calendar date (YYYY-MM-DD) of an ISO timestamp. */
export function localDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Ports the old SQLite month summary to plain data so any storage backend can feed it. */
export function monthSummary(transactions: TransactionRow[], categories: CategoryRow[], anchor: Date, currency = 'LKR'): MonthSummary {
  const { start, end } = monthBounds(anchor);
  const inMonth = transactions.filter(t => t.currency === currency && t.occurred_at >= start && t.occurred_at < end);
  const confirmed = inMonth.filter(t => t.review_status === 'confirmed');
  const sum = (direction: TransactionRow['direction']) => confirmed.filter(t => t.direction === direction).reduce((total, t) => total + t.amount_minor, 0);
  const incomeMinor = sum('income');
  const expenseMinor = sum('expense');
  const refundMinor = sum('refund');

  const categoryById = new Map(categories.map(c => [c.id, c]));
  const byCategoryMap = new Map<string | null, number>();
  const daily = new Map<string, { incomeMinor: number; expenseMinor: number }>();
  for (const t of confirmed) {
    const spend = spendMinor(t);
    if (t.direction === 'expense' || t.direction === 'refund') {
      const id = t.category_id ?? (categoryById.has(MISC_CATEGORY_ID) ? MISC_CATEGORY_ID : null);
      byCategoryMap.set(id, (byCategoryMap.get(id) ?? 0) + spend);
    }
    if (t.direction === 'income' || spend !== 0) {
      const day = localDate(t.occurred_at);
      const entry = daily.get(day) ?? { incomeMinor: 0, expenseMinor: 0 };
      if (t.direction === 'income') entry.incomeMinor += t.amount_minor;
      entry.expenseMinor += spend;
      daily.set(day, entry);
    }
  }
  const byCategory = [...byCategoryMap].filter(([, amount]) => amount > 0)
    .map(([categoryId, amountMinor]) => {
      const category = categoryId ? categoryById.get(categoryId) : undefined;
      return { categoryId, categoryName: category?.name ?? 'Misc', amountMinor, color: category?.color ?? '#C5C3BB' };
    })
    .sort((a, b) => b.amountMinor - a.amountMinor);
  const days = [...daily].sort(([a], [b]) => a.localeCompare(b));
  return {
    start, end, currency, incomeMinor, expenseMinor, refundMinor,
    netSpendMinor: Math.max(0, expenseMinor - refundMinor),
    transactionCount: inMonth.length,
    // Review is a to-do list, so it counts every item waiting, whatever its month or currency.
    reviewCount: transactions.filter(t => t.review_status === 'needs_review').length,
    byCategory,
    dailySpend: days.filter(([, v]) => v.expenseMinor !== 0).map(([date, v]) => ({ date, amountMinor: v.expenseMinor })),
    dailyFlow: days.map(([date, v]) => ({ date, ...v })),
  };
}

export function budgetProgress(budget: BudgetRow, categoryIds: string[], transactions: TransactionRow[], anchor: Date): BudgetProgress {
  const period = budgetPeriod(budget.start_date, budget.recurrence, anchor);
  const periodEnd = budget.end_date && budget.end_date < period.end ? budget.end_date : period.end;
  const scope = new Set(categoryIds);
  const spent = transactions
    .filter(t => t.review_status === 'confirmed' && t.currency === budget.currency && t.occurred_at >= period.start && t.occurred_at < periodEnd)
    .filter(t => scope.size === 0 || (t.category_id != null && scope.has(t.category_id)))
    .reduce((total, t) => total + spendMinor(t), 0);
  const spentMinor = Math.max(0, spent);
  return {
    budget, periodStart: period.start, periodEnd, spentMinor,
    remainingMinor: budget.limit_minor - spentMinor,
    fraction: budget.limit_minor === 0 ? (spentMinor > 0 ? 1 : 0) : spentMinor / budget.limit_minor,
  };
}

/** How far through a period today is, counting today as used: day 3 of 7 is 3/7. */
export function periodPace(start: string, end: string, today: Date): { day: number; days: number; fraction: number } {
  // Both ends are local midnights; going through calendar days keeps a clock change from adding or losing one.
  const dayNumber = (d: Date) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);
  const first = dayNumber(new Date(start));
  const days = Math.max(1, dayNumber(new Date(end)) - first);
  const day = Math.min(days, Math.max(0, dayNumber(today) - first + 1));
  return { day, days, fraction: day / days };
}

export function yearFlow(transactions: TransactionRow[], year: number, currency = 'LKR'): YearFlowPoint[] {
  const points = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, incomeMinor: 0, expenseMinor: 0 }));
  for (const t of transactions) {
    if (t.review_status !== 'confirmed' || t.currency !== currency) continue;
    const d = new Date(t.occurred_at);
    if (d.getFullYear() !== year) continue;
    const point = points[d.getMonth()];
    if (t.direction === 'income') point.incomeMinor += t.amount_minor;
    else point.expenseMinor += spendMinor(t);
  }
  return points;
}

/** Confirmed balance change per account, used to estimate balances from a starting point. */
export function accountChanges(transactions: TransactionRow[]): Record<string, number> {
  const changes: Record<string, number> = {};
  const add = (id: string | null, amount: number) => { if (id) changes[id] = (changes[id] ?? 0) + amount; };
  for (const t of transactions) {
    if (t.review_status !== 'confirmed') continue;
    if (t.direction === 'income' || t.direction === 'refund') add(t.account_id, t.amount_minor);
    else if (t.direction === 'expense') add(t.account_id, -t.amount_minor);
    else if (t.direction === 'transfer') {
      add(t.account_id, -t.amount_minor);
      // Money moved to another account arrives there, such as an ATM withdrawal into Cash. A credit card's own balance comes
      // from `creditCardStatus`, which counts these payments itself.
      add(t.transfer_account_id, t.amount_minor);
    }
  }
  return changes;
}

/**
 * Net confirmed spend in the first `days` days of the month containing `anchor` (local calendar).
 * Used to compare a month in progress with the same stretch of an earlier month; `days` is clamped
 * to the month's length, so day 31 against a 30-day month compares the whole month.
 */
export function spendInFirstDays(transactions: TransactionRow[], anchor: Date, days: number, currency = 'LKR'): number {
  const y = anchor.getFullYear();
  const m = anchor.getMonth();
  const length = new Date(y, m + 1, 0).getDate();
  const start = new Date(y, m, 1).toISOString();
  const end = new Date(y, m, Math.min(Math.max(days, 0), length) + 1).toISOString();
  const total = transactions
    .filter(t => t.review_status === 'confirmed' && t.currency === currency && t.occurred_at >= start && t.occurred_at < end)
    .reduce((sum, t) => sum + spendMinor(t), 0);
  return Math.max(0, total);
}
