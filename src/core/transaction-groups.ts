import type { TransactionRow } from './types';

export interface DayGroup<T> { key: string; label: string; items: T[] }
export interface MonthGroup<T> { key: string; label: string; days: DayGroup<T>[] }

const pad = (n: number) => String(n).padStart(2, '0');

function dayLabel(d: Date, now: Date): string {
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (d.toDateString() === now.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return new Intl.DateTimeFormat('en-LK', { weekday: 'short', day: 'numeric', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' }).format(d);
}

/**
 * Groups transactions, newest first, into calendar months and then days (local time). Input order is kept, so a list that is
 * already sorted stays sorted; a month or day that appears again later in the list is merged into its first group.
 */
export function groupByMonthAndDay<T extends Pick<TransactionRow, 'occurred_at'>>(items: T[], now = new Date()): MonthGroup<T>[] {
  const months = new Map<string, MonthGroup<T>>();
  for (const item of items) {
    const d = new Date(item.occurred_at);
    const monthKey = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
    let month = months.get(monthKey);
    if (!month) {
      month = { key: monthKey, label: new Intl.DateTimeFormat('en-LK', { month: 'long', year: 'numeric' }).format(d), days: [] };
      months.set(monthKey, month);
    }
    const dayKey = `${monthKey}-${pad(d.getDate())}`;
    let day = month.days.find(g => g.key === dayKey);
    if (!day) { day = { key: dayKey, label: dayLabel(d, now), items: [] }; month.days.push(day); }
    day.items.push(item);
  }
  return [...months.values()];
}
