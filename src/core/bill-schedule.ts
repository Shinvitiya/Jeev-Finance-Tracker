import { billStatus, dueDateOf } from './bills';
import { addMonths } from './local-date';
import type { BillRow } from './types';

export interface ScheduledPayment {
  billId: string;
  name: string;
  categoryId: string | null;
  /** Local date (YYYY-MM-DD) the payment falls due. */
  dueDate: string;
  amountMinor: number;
  currency: string;
  /** Which payment of the bill this is, counting from 1. */
  number: number;
  /** How many payments the plan has, or null for one that carries on. */
  of: number | null;
  paid: boolean;
}

export interface ScheduleMonth {
  /** "2026-12". */
  month: string;
  payments: ScheduledPayment[];
  /** Everything falling due in the month, per currency, paid or not. */
  totals: Record<string, number>;
  /** What is still to be paid in the month, per currency. */
  leftTotals: Record<string, number>;
  /** Past the window shown for subscriptions, so it holds instalments only. Worth tucking away. */
  later: boolean;
}

/** Guards against a very old weekly bill generating thousands of dates. */
const MAX_PER_BILL = 1000;

/**
 * Every payment of every bill laid out by month, from the current month (or the earliest unpaid payment, if one is overdue).
 * A subscription that carries on is shown for `ongoing` months, since it only repeats; an instalment plan is shown through its
 * last payment, up to `plans` months. A payment counts as paid when the bill's paid count has reached it, and a cancelled bill
 * only contributes what was already paid. Months with nothing in them are left out.
 */
export function monthlySchedule(bills: readonly BillRow[], today: string, windows: { ongoing?: number; plans?: number } = {}): ScheduleMonth[] {
  const thisMonth = today.slice(0, 7);
  const monthsAhead = (months: number) => addMonths(`${thisMonth}-01`, Math.max(1, months) - 1).slice(0, 7);
  const lastOngoing = monthsAhead(windows.ongoing ?? 3);
  const lastPlan = monthsAhead(windows.plans ?? 12);
  const all: (ScheduledPayment & { month: string })[] = [];
  for (const bill of bills) {
    const limit = Math.min(billStatus(bill) === 'ended' ? bill.paid_count : bill.total_payments ?? MAX_PER_BILL, MAX_PER_BILL);
    const lastMonth = bill.total_payments == null ? lastOngoing : lastPlan;
    for (let i = 0; i < limit; i++) {
      const dueDate = dueDateOf(bill, i);
      const month = dueDate.slice(0, 7);
      if (month > lastMonth) break;
      all.push({
        billId: bill.id, name: bill.name, categoryId: bill.category_id, dueDate, amountMinor: bill.amount_minor, currency: bill.currency,
        number: i + 1, of: bill.total_payments, paid: i < bill.paid_count, month,
      });
    }
  }
  const earliestUnpaid = all.filter(p => !p.paid).map(p => p.month).sort()[0];
  const first = earliestUnpaid && earliestUnpaid < thisMonth ? earliestUnpaid : thisMonth;

  const byMonth = new Map<string, ScheduleMonth>();
  for (const { month, ...payment } of all.filter(p => p.month >= first).sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.name.localeCompare(b.name))) {
    const entry = byMonth.get(month) ?? { month, payments: [], totals: {}, leftTotals: {}, later: month > lastOngoing };
    entry.payments.push(payment);
    entry.totals[payment.currency] = (entry.totals[payment.currency] ?? 0) + payment.amountMinor;
    if (!payment.paid) entry.leftTotals[payment.currency] = (entry.leftTotals[payment.currency] ?? 0) + payment.amountMinor;
    byMonth.set(month, entry);
  }
  return [...byMonth.values()].sort((a, b) => a.month.localeCompare(b.month));
}
