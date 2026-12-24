/*
 * Calendar dates kept as `YYYY-MM-DD` text in the person's own time zone. A bill due on the 12th is due on the 12th wherever
 * the phone is, so these are never turned into UTC instants.
 */

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Whether the text is a real calendar date like `2026-02-28` (not `2026-02-30`). */
export function isLocalDate(text: string): boolean {
  const parts = DATE.exec(text);
  if (!parts) return false;
  const [year, month, day] = [Number(parts[1]), Number(parts[2]), Number(parts[3])];
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

export function parseLocalDate(text: string): Date {
  if (!isLocalDate(text)) throw new Error(`Not a calendar date: ${text}`);
  const [year, month, day] = text.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function formatLocalDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function todayLocal(now: Date = new Date()): string {
  return formatLocalDate(now);
}

/** The instant `time`'s clock time falls on the calendar date `date`, for moving something to another day but not another hour. */
export function atDate(date: string, time: Date): Date {
  const day = parseLocalDate(date);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), time.getHours(), time.getMinutes(), time.getSeconds(), time.getMilliseconds());
}

/** Whole days from `from` to `to`; negative when `to` is earlier. Counted on the calendar, so a daylight saving change can't skew it. */
export function daysBetween(from: string, to: string): number {
  const a = parseLocalDate(from);
  const b = parseLocalDate(to);
  return Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86_400_000);
}

/** `date` moved by whole months, keeping the day of the month where it exists and otherwise using the month's last day. */
export function addMonths(date: string, months: number): string {
  const start = parseLocalDate(date);
  const index = start.getFullYear() * 12 + start.getMonth() + months;
  const year = Math.floor(index / 12);
  const month = index - year * 12;
  const last = new Date(year, month + 1, 0).getDate();
  return formatLocalDate(new Date(year, month, Math.min(start.getDate(), last)));
}

export function addDays(date: string, days: number): string {
  const start = parseLocalDate(date);
  return formatLocalDate(new Date(start.getFullYear(), start.getMonth(), start.getDate() + days));
}
