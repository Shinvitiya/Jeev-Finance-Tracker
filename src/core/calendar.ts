import { formatLocalDate, parseLocalDate } from './local-date';

export interface CalendarDay {
  /** `YYYY-MM-DD`. */
  date: string;
  /** Whether it belongs to the month being shown, as opposed to the days of the neighbouring months that fill out the first and last week. */
  inMonth: boolean;
}

/** Column headings of the month grid, which starts the week on Monday. */
export const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] as const;

/** The first day of the month containing `date`. */
export function monthStart(date: string): string {
  const d = parseLocalDate(date);
  return formatLocalDate(new Date(d.getFullYear(), d.getMonth(), 1));
}

/** The month containing `date` as rows of seven days, Monday first, with only as many weeks as the month needs. */
export function monthWeeks(date: string): CalendarDay[][] {
  const d = parseLocalDate(date);
  const year = d.getFullYear();
  const month = d.getMonth();
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  const length = new Date(year, month + 1, 0).getDate();
  const weeks = Math.ceil((offset + length) / 7);
  return Array.from({ length: weeks }, (_, week) => Array.from({ length: 7 }, (_, day) => {
    const cell = new Date(year, month, 1 - offset + week * 7 + day);
    return { date: formatLocalDate(cell), inMonth: cell.getMonth() === month };
  }));
}

/** "December 2026". */
export function monthTitle(date: string): string {
  return new Intl.DateTimeFormat('en-LK', { month: 'long', year: 'numeric' }).format(parseLocalDate(date));
}
