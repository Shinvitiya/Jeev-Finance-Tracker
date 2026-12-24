import { addDays, addMonths, daysBetween, formatLocalDate, parseLocalDate, todayLocal } from './local-date';

export type PeriodUnit = 'day' | 'month' | 'year';

/** A day, month or year on the person's own calendar. `date` is always its first day (`YYYY-MM-DD`), so equal periods are equal text. */
export interface Period { unit: PeriodUnit; date: string }

/** Instants from `start` up to, but not including, `end`, comparable with a transaction's `occurred_at`. */
export interface DateRange { start: string; end: string }

/** The day, month or year that contains `date`. */
export function periodOf(unit: PeriodUnit, date: Date | string): Period {
  const d = typeof date === 'string' ? parseLocalDate(date) : date;
  return { unit, date: formatLocalDate(new Date(d.getFullYear(), unit === 'year' ? 0 : d.getMonth(), unit === 'day' ? d.getDate() : 1)) };
}

/** The period `by` steps later, or earlier when negative. */
export function shiftPeriod({ unit, date }: Period, by: number): Period {
  return { unit, date: unit === 'day' ? addDays(date, by) : addMonths(date, unit === 'year' ? by * 12 : by) };
}

/** Local midnight to local midnight. */
function range(from: string, until: string): DateRange {
  return { start: parseLocalDate(from).toISOString(), end: parseLocalDate(until).toISOString() };
}

export function periodRange(period: Period): DateRange {
  return range(period.date, shiftPeriod(period, 1).date);
}

export function inRange(occurredAt: string, { start, end }: DateRange): boolean {
  return occurredAt >= start && occurredAt < end;
}

/** "Today", "Fri 4 Dec", "December" or "2026". The year is only added when it isn't this one, and then the month is shortened: "Nov 2025". */
export function periodLabel({ unit, date }: Period, now = new Date()): string {
  const d = parseLocalDate(date);
  if (unit === 'year') return String(d.getFullYear());
  const thisYear = d.getFullYear() === now.getFullYear();
  if (unit === 'month') return new Intl.DateTimeFormat('en-GB', thisYear ? { month: 'long' } : { month: 'short', year: 'numeric' }).format(d);
  const ago = daysBetween(date, todayLocal(now));
  if (ago === 0) return 'Today';
  if (ago === 1) return 'Yesterday';
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', ...(thisYear ? { weekday: 'short' } : { year: 'numeric' }) }).format(d).replace(',', '');
}

/**
 * What a month or year is compared with: the one before it. While it is still going, only the same stretch of the one before
 * counts, or a month would look cheap until its last day. The stretch stops at the end of a shorter month.
 */
export function comparison(period: Period & { unit: 'month' | 'year' }, now = new Date()): { range: DateRange; label: string } {
  const before = shiftPeriod(period, -1);
  const today = todayLocal(now);
  const name = period.unit === 'year' ? before.date.slice(0, 4) : new Intl.DateTimeFormat('en-GB', { month: 'short' }).format(parseLocalDate(before.date));
  if (periodOf(period.unit, today).date !== period.date) return { range: periodRange(before), label: name };
  if (period.unit === 'year') return { range: range(before.date, addDays(addMonths(today, -12), 1)), label: `1 Jan–${new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(now)} ${name}` };
  const until = [addDays(before.date, daysBetween(period.date, today) + 1), period.date].sort()[0];
  return { range: range(before.date, until), label: `${name} 1–${daysBetween(before.date, until)}` };
}
