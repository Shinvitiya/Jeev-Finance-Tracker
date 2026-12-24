import { monthlySchedule } from './bill-schedule';
import { budgetPeriod } from './dates';
import { daysBetween, formatLocalDate } from './local-date';
import { spendMinor } from './spending-detail';
import { budgetProgress, localDate } from './summary';
import type { BillRow, BudgetCategoryRow, BudgetRow, TransactionRow } from './types';

export interface MonthPlan {
  /** What the budgets allow for this calendar month. A weekly or yearly budget counts its share of the month. */
  budgetMinor: number;
  /** Spent this month on what the budgets cover. */
  spentMinor: number;
  /** Running total at the end of each day so far, starting with the 1st. */
  cumulative: number[];
  /** Today's day of the month, or the last day for a month that is over. */
  day: number;
  days: number;
  /** How far spending is below an even pace. Negative when it is ahead of it. */
  underPaceMinor: number;
  /** Set only for the month in progress. */
  today: {
    /** What can still go today and leave the same for every other day. Whole rupees, rounded down, never below zero. */
    safeMinor: number;
    /** Left for the rest of the month, after the bills set aside. Negative when over budget. */
    leftMinor: number;
    /** Days left, counting today. */
    daysLeft: number;
    /** Unpaid bills due by the end of the month that would come out of these budgets. */
    billsMinor: number;
  } | null;
}

interface PlannedBudget { budget: BudgetRow; categoryIds: string[]; monthMinor: number }

const dayOf = (iso: string) => localDate(iso);
const later = (a: string, b: string) => (a > b ? a : b);
const earlier = (a: string, b: string) => (a < b ? a : b);

/** The budget's allowance for `from` up to but not including `to`, giving each period's limit out evenly over its days. */
function allowance(budget: BudgetRow, from: string, to: string): number {
  let total = 0;
  let cursor = later(from, dayOf(budgetPeriod(budget.start_date, budget.recurrence, new Date(0)).start));
  const stop = budget.end_date ? earlier(to, dayOf(budget.end_date)) : to;
  while (cursor < stop) {
    const [y, m, d] = cursor.split('-').map(Number);
    const period = budgetPeriod(budget.start_date, budget.recurrence, new Date(y, m - 1, d));
    const [start, end] = [dayOf(period.start), dayOf(period.end)];
    const until = earlier(end, stop);
    total += (budget.limit_minor * daysBetween(cursor, until)) / daysBetween(start, end);
    cursor = until;
  }
  return total;
}

/**
 * The budgets to add up, without counting the same money twice. A budget for all spending already holds every other, so the
 * tightest of those stands alone; otherwise one whose categories all sit inside a wider budget is left out.
 */
function countedBudgets(budgets: PlannedBudget[]): PlannedBudget[] {
  const overall = budgets.filter(b => b.categoryIds.length === 0).sort((a, b) => a.monthMinor - b.monthMinor);
  if (overall.length) return [overall[0]];
  const covered = new Set<string>();
  return [...budgets].sort((a, b) => b.categoryIds.length - a.categoryIds.length).filter(b => {
    if (b.categoryIds.every(id => covered.has(id))) return false;
    b.categoryIds.forEach(id => covered.add(id));
    return true;
  });
}

/**
 * How a month is going against its budgets, and for the month in progress what is safe to spend today: what the budgets have
 * left, minus the bills still due, shared evenly over the days left. Null when no budget covers the month.
 */
export function monthPlan(
  data: { budgets: BudgetRow[]; budgetCategories: BudgetCategoryRow[]; transactions: TransactionRow[]; bills: BillRow[] },
  month: Date, now: Date, currency = 'LKR',
): MonthPlan | null {
  const first = formatLocalDate(new Date(month.getFullYear(), month.getMonth(), 1));
  const next = formatLocalDate(new Date(month.getFullYear(), month.getMonth() + 1, 1));
  const todayDate = formatLocalDate(now);
  const current = todayDate >= first && todayDate < next;
  if (todayDate < first) return null;

  const budgets = countedBudgets(data.budgets
    .filter(b => b.is_active && b.currency === currency)
    .map(budget => ({
      budget, categoryIds: data.budgetCategories.filter(link => link.budget_id === budget.id).map(link => link.category_id),
      monthMinor: allowance(budget, first, next),
    }))
    .filter(b => b.monthMinor > 0));
  if (!budgets.length) return null;

  const scope = budgets[0].categoryIds.length ? new Set(budgets.flatMap(b => b.categoryIds)) : null;
  const covers = (categoryId: string | null) => scope === null || (categoryId !== null && scope.has(categoryId));

  const days = daysBetween(first, next);
  const day = current ? now.getDate() : days;
  const perDay = Array.from({ length: day }, () => 0);
  let spentToday = 0;
  for (const t of data.transactions) {
    const amount = spendMinor(t, currency);
    if (amount === null || !covers(t.category_id)) continue;
    const date = dayOf(t.occurred_at);
    if (date < first || date >= next) continue;
    // Something dated later this month is already spent as far as the budgets go, so it counts from today.
    perDay[Math.min(day, Number(date.slice(8))) - 1] += amount;
    // A bill was set aside beforehand, so paying it doesn't use up the day's share.
    if (date === todayDate && !t.recurring_id) spentToday += amount;
  }
  let running = 0;
  const cumulative = perDay.map(amount => (running += amount));
  const spentMinor = Math.max(0, running);
  const budgetMinor = Math.round(budgets.reduce((sum, b) => sum + b.monthMinor, 0));
  const plan: MonthPlan = {
    budgetMinor, spentMinor, cumulative, day, days,
    underPaceMinor: Math.round((budgetMinor * day) / days) - spentMinor,
    today: null,
  };
  if (!current) return plan;

  const daysLeft = days - day + 1;
  const available = budgets.reduce((sum, { budget, categoryIds }) => {
    const progress = budgetProgress(budget, categoryIds, data.transactions, now);
    const end = dayOf(progress.periodEnd);
    const until = earlier(end, next);
    if (until <= todayDate) return sum; // The budget has ended.
    // A period that runs past the month only lends it a share of what is left; one that ends sooner is followed by the next.
    const share = daysBetween(todayDate, until) / daysBetween(todayDate, end);
    return sum + progress.remainingMinor * share + allowance(budget, until, next);
  }, 0);
  const billsMinor = monthlySchedule(data.bills, todayDate, { ongoing: 1, plans: 1 })
    .flatMap(m => m.payments)
    .filter(p => !p.paid && p.currency === currency && covers(p.categoryId))
    .reduce((sum, p) => sum + p.amountMinor, 0);
  const leftMinor = Math.floor(available - billsMinor);
  const safe = (leftMinor + spentToday) / daysLeft - spentToday;
  return {
    ...plan,
    today: { safeMinor: Math.max(0, Math.min(leftMinor, Math.floor(safe / 100) * 100)), leftMinor, daysLeft, billsMinor },
  };
}
