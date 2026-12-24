import { addDays, addMonths, daysBetween, isLocalDate, parseLocalDate } from './local-date';
import { newTransactionRow } from './new-transaction';
import type { BillRow, BillUnit, TransactionRow } from './types';

export type BillStatus = 'active' | 'completed' | 'ended';

export const BILL_UNITS: readonly BillUnit[] = ['week', 'month', 'year'];

type Schedule = Pick<BillRow, 'start_date' | 'unit' | 'every_n'>;

/**
 * Where a bill stands. `ended` is a subscription the person cancelled (or any bill they stopped); `completed` is a fixed run
 * whose last payment has been made.
 */
export function billStatus(bill: Pick<BillRow, 'ended_at' | 'total_payments' | 'paid_count'>): BillStatus {
  if (bill.ended_at) return 'ended';
  if (bill.total_payments != null && bill.paid_count >= bill.total_payments) return 'completed';
  return 'active';
}

/**
 * The due date of payment number `index` (0 is the first). Each is counted from the start date, not from the one before, so a
 * bill due on the 31st goes 31 Jan, 28 Feb, 31 Mar instead of drifting to the 28th for good.
 */
export function dueDateOf(schedule: Schedule, index: number): string {
  const steps = index * schedule.every_n;
  if (schedule.unit === 'week') return addDays(schedule.start_date, steps * 7);
  return addMonths(schedule.start_date, schedule.unit === 'year' ? steps * 12 : steps);
}

/** When the next payment is due, or null once the bill has ended or its last payment is made. */
export function nextDueDate(bill: BillRow): string | null {
  return billStatus(bill) === 'active' ? dueDateOf(bill, bill.paid_count) : null;
}

/** The date of the final payment of a fixed run; null for a subscription that carries on. */
export function lastDueDate(bill: BillRow): string | null {
  return bill.total_payments == null ? null : dueDateOf(bill, bill.total_payments - 1);
}

export function remainingPayments(bill: BillRow): number | null {
  return bill.total_payments == null ? null : Math.max(0, bill.total_payments - bill.paid_count);
}

/** What a fixed run costs in all, or null for a subscription. */
export function totalMinor(bill: Pick<BillRow, 'amount_minor' | 'total_payments'>): number | null {
  return bill.total_payments == null ? null : bill.amount_minor * bill.total_payments;
}

/** What is still to pay on a fixed run; null for a subscription. A cancelled run owes nothing more. */
export function remainingMinor(bill: BillRow): number | null {
  const left = remainingPayments(bill);
  if (left == null) return null;
  return billStatus(bill) === 'ended' ? 0 : left * bill.amount_minor;
}

/** The average monthly cost, so weekly and yearly bills can be added up with monthly ones. */
export function monthlyMinor(bill: Pick<BillRow, 'amount_minor' | 'unit' | 'every_n'>): number {
  const months = bill.unit === 'week' ? (bill.every_n * 7 * 12) / 365 : bill.unit === 'year' ? bill.every_n * 12 : bill.every_n;
  return Math.round(bill.amount_minor / months);
}

export function scheduleLabel(bill: Pick<BillRow, 'unit' | 'every_n'>): string {
  return bill.every_n === 1 ? `Every ${bill.unit}` : `Every ${bill.every_n} ${bill.unit}s`;
}

/** Marks the next payment paid. */
export function markPaid(bill: BillRow, now: string): BillRow {
  if (billStatus(bill) !== 'active') throw new Error('This bill has no payments left');
  return { ...bill, paid_count: bill.paid_count + 1, updated_at: now };
}

/** Takes the last payment back, for one marked paid by mistake. */
export function unmarkPaid(bill: BillRow, now: string): BillRow {
  return { ...bill, paid_count: Math.max(0, bill.paid_count - 1), updated_at: now };
}

/** The expense a payment adds to Activity. It points back at the bill, so the payments can be listed later. */
export function paymentTransaction(bill: BillRow, input: { id: string; accountId: string | null; at: string; bankName?: string | null }): TransactionRow {
  return newTransactionRow({
    id: input.id, direction: 'expense', amountMinor: bill.amount_minor, currency: bill.currency, merchant: bill.name,
    accountId: input.accountId, categoryId: bill.category_id, recurringId: bill.id, at: input.at, bankName: input.bankName,
    notes: bill.total_payments != null ? `Payment ${bill.paid_count + 1} of ${bill.total_payments}` : null,
  });
}

/** Stops a bill (a cancelled subscription, or a plan paid off early). */
export function endBill(bill: BillRow, now: string): BillRow {
  return { ...bill, ended_at: now, updated_at: now };
}

export function resumeBill(bill: BillRow, now: string): BillRow {
  return { ...bill, ended_at: null, updated_at: now };
}

export type DueTone = 'overdue' | 'soon' | 'later';

/** How close a due date is, in words: "Due today", "In 3 days", "2 days overdue", or the date itself once it is far off. */
export function dueLabel(due: string, today: string): { text: string; tone: DueTone } {
  const days = daysBetween(today, due);
  if (days < 0) return { text: `${-days} day${days === -1 ? '' : 's'} overdue`, tone: 'overdue' };
  if (days === 0) return { text: 'Due today', tone: 'soon' };
  if (days === 1) return { text: 'Due tomorrow', tone: 'soon' };
  if (days <= 7) return { text: `In ${days} days`, tone: 'soon' };
  return { text: formatDay(due, today), tone: 'later' };
}

/** A date as "12 Dec", with the year added when it isn't this year's. */
export function formatDay(date: string, today: string): string {
  const sameYear = parseLocalDate(date).getFullYear() === parseLocalDate(today).getFullYear();
  return new Intl.DateTimeFormat('en-LK', { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) }).format(parseLocalDate(date));
}

export interface BillInput {
  name: string;
  amountMinor: number;
  currency: string;
  accountId: string | null;
  categoryId: string | null;
  everyN: number;
  unit: BillUnit;
  startDate: string;
  /** Null for a subscription with no end. */
  totalPayments: number | null;
  note: string | null;
}

/** A bill row from what the form collected. Editing keeps the payments already made and whether it has ended. */
export function buildBill(input: BillInput, id: string, now: string, existing?: BillRow): BillRow {
  return {
    id, name: input.name.trim(), amount_minor: input.amountMinor, currency: input.currency,
    account_id: input.accountId, category_id: input.categoryId, every_n: input.everyN, unit: input.unit,
    start_date: input.startDate, total_payments: input.totalPayments,
    paid_count: existing?.paid_count ?? 0, ended_at: existing?.ended_at ?? null,
    note: input.note?.trim() || null, created_at: existing?.created_at ?? now, updated_at: now,
  };
}

/** The first problem with a bill's details, or null when they are fine. Used by the form and checked again before saving. */
export function billProblem(input: BillInput, paidSoFar = 0): string | null {
  if (!input.name.trim()) return 'Give the bill a name';
  if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor <= 0) return 'Enter an amount greater than zero';
  if (!Number.isInteger(input.everyN) || input.everyN < 1 || input.everyN > 99) return 'Repeat every 1 to 99';
  if (!isLocalDate(input.startDate)) return 'Pick the date the first payment is due';
  if (input.totalPayments != null) {
    if (!Number.isInteger(input.totalPayments) || input.totalPayments < 1 || input.totalPayments > 600) return 'Enter how many payments, from 1 to 600';
    if (input.totalPayments < paidSoFar) return `${paidSoFar} payment${paidSoFar === 1 ? ' is' : 's are'} already made, so it can't have fewer`;
  }
  return null;
}
