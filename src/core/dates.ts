import { isLocalDate, parseLocalDate } from './local-date';
import type { BudgetRecurrence } from './types';

export function monthBounds(anchor: Date): { start: string; end: string } {
  const y = anchor.getFullYear();
  const m = anchor.getMonth();
  return { start: new Date(y, m, 1).toISOString(), end: new Date(y, m + 1, 1).toISOString() };
}

/** Half-open local-calendar periods; ISO timestamps are UTC for database comparison. */
export function budgetPeriod(startDate: string, recurrence: BudgetRecurrence, anchor: Date): { start: string; end: string } {
  // A plain date is a day on the person's own calendar. `new Date` would read it as UTC, a day early west of Greenwich.
  const start = isLocalDate(startDate) ? parseLocalDate(startDate) : new Date(startDate);
  if (Number.isNaN(start.getTime())) throw new Error('Invalid budget start date');
  let cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const target = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
  if (target < cursor) return { start: cursor.toISOString(), end: advance(cursor, recurrence).toISOString() };
  while (true) {
    const next = advance(cursor, recurrence);
    if (target < next) return { start: cursor.toISOString(), end: next.toISOString() };
    cursor = next;
  }
}

function advance(date: Date, recurrence: BudgetRecurrence): Date {
  if (recurrence === 'weekly') return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 7);
  if (recurrence === 'yearly') return new Date(date.getFullYear() + 1, date.getMonth(), Math.min(date.getDate(), daysInMonth(date.getFullYear() + 1, date.getMonth())));
  const year = date.getFullYear() + Math.floor((date.getMonth() + 1) / 12);
  const month = (date.getMonth() + 1) % 12;
  return new Date(year, month, Math.min(date.getDate(), daysInMonth(year, month)));
}

function daysInMonth(year: number, month: number): number { return new Date(year, month + 1, 0).getDate(); }
