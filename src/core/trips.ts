import { daysBetween, formatLocalDate } from './local-date';
import { spendMinor } from './spending-detail';
import { MISC_CATEGORY_ID } from './summary';
import type { TransactionRow } from './types';

/*
 * A trip or event is a name on transactions, kept in `tags_json` as `trip:<name>`, so it syncs and is backed up with the
 * transaction and needs no table of its own. A transaction is in one trip at most, so trip totals never overlap. A trip exists
 * for as long as some transaction has its name. Other tags are left alone.
 */

const PREFIX = 'trip:';
export const MAX_TRIP_NAME = 40;

function readTags(tagsJson: string): unknown[] {
  try {
    const tags: unknown = JSON.parse(tagsJson);
    return Array.isArray(tags) ? tags : [];
  } catch {
    return [];
  }
}

const isTripTag = (tag: unknown): tag is string => typeof tag === 'string' && tag.startsWith(PREFIX);

/** The name as it is stored: no space around it, single spaces inside, and not too long. Empty when there is nothing left. */
export function cleanTripName(name: string): string {
  return Array.from(name.trim().replace(/\s+/g, ' ')).slice(0, MAX_TRIP_NAME).join('').trim();
}

/** Names that differ only in capitals or spacing are the same trip. */
const tripKey = (name: string) => cleanTripName(name).toLowerCase();

export function isSameTrip(a: string | null, b: string | null): boolean {
  return a !== null && b !== null && tripKey(a) === tripKey(b);
}

/** The trip a transaction is in, or null. */
export function tripOf(t: Pick<TransactionRow, 'tags_json'>): string | null {
  const tag = readTags(t.tags_json).find(isTripTag);
  return tag ? cleanTripName(tag.slice(PREFIX.length)) || null : null;
}

/** `tagsJson` with its trip set, or taken away with null. */
export function withTrip(tagsJson: string, name: string | null): string {
  const clean = name === null ? '' : cleanTripName(name);
  const others = readTags(tagsJson).filter(tag => !isTripTag(tag));
  return JSON.stringify(clean ? [...others, PREFIX + clean] : others);
}

/** The trip's name as already used, so typing "kandy trip" joins "Kandy Trip" and leaves its spelling alone. */
export function knownTripName(transactions: readonly TransactionRow[], name: string): string {
  for (const t of transactions) {
    const trip = tripOf(t);
    if (isSameTrip(trip, name)) return trip!;
  }
  return cleanTripName(name);
}

/** Puts the transactions with these ids in a trip, moving them from any other, or takes them out of theirs with null. */
export function setTrip(transactions: TransactionRow[], ids: readonly string[], name: string | null, stamp: string): TransactionRow[] {
  const wanted = new Set(ids);
  const trip = name === null ? null : knownTripName(transactions, name);
  if (trip === '') return transactions;
  return transactions.map(t => (wanted.has(t.id) && tripOf(t) !== trip ? { ...t, tags_json: withTrip(t.tags_json, trip), updated_at: stamp } : t));
}

/** Renames a trip. Given the name of another trip, the two become one. */
export function renameTrip(transactions: TransactionRow[], from: string, to: string, stamp: string): TransactionRow[] {
  // A change of capitals only is a real rename, so it must not be turned back into the spelling already used.
  const name = isSameTrip(from, to) ? cleanTripName(to) : knownTripName(transactions, to);
  if (!name) return transactions;
  return transactions.map(t => {
    const trip = tripOf(t);
    return isSameTrip(trip, from) && trip !== name ? { ...t, tags_json: withTrip(t.tags_json, name), updated_at: stamp } : t;
  });
}

const newestFirst = (a: TransactionRow, b: TransactionRow) => b.occurred_at.localeCompare(a.occurred_at);

/** Everything in the trip, newest first. */
export function tripTransactions(transactions: readonly TransactionRow[], name: string): TransactionRow[] {
  return transactions.filter(t => isSameTrip(tripOf(t), name)).sort(newestFirst);
}

export interface TripSummary {
  name: string;
  /** The first and last day with a transaction, as `YYYY-MM-DD`. */
  start: string;
  end: string;
  days: number;
  count: number;
  /** Confirmed spending with refunds taken off, by the same rules as Insights. */
  totalMinor: number;
  /** In the list but not in the total: charges in another currency, and ones still waiting for review. */
  foreign: number;
  toReview: number;
  byCategory: { categoryId: string | null; amountMinor: number }[];
}

function summarise(rows: TransactionRow[], currency: string): TripSummary {
  const days = rows.map(t => formatLocalDate(new Date(t.occurred_at))).sort();
  const totals = new Map<string | null, number>();
  let totalMinor = 0;
  let foreign = 0;
  let toReview = 0;
  for (const t of rows) {
    if (t.review_status !== 'confirmed') toReview += 1;
    else if (t.currency !== currency) foreign += 1;
    const amount = spendMinor(t, currency);
    if (amount === null) continue;
    totalMinor += amount;
    // As in the month summary, spending without a category is part of Misc.
    const category = t.category_id ?? MISC_CATEGORY_ID;
    totals.set(category, (totals.get(category) ?? 0) + amount);
  }
  const [start, end] = [days[0], days[days.length - 1]];
  return {
    name: tripOf(rows[0])!, start, end, days: daysBetween(start, end) + 1, count: rows.length, totalMinor, foreign, toReview,
    byCategory: [...totals].map(([categoryId, amountMinor]) => ({ categoryId, amountMinor })).filter(c => c.amountMinor > 0).sort((a, b) => b.amountMinor - a.amountMinor),
  };
}

/** Every trip, the one with the latest transaction first. It goes by the spelling on that transaction. */
export function listTrips(transactions: readonly TransactionRow[], currency = 'LKR'): TripSummary[] {
  const byKey = new Map<string, TransactionRow[]>();
  for (const t of [...transactions].sort(newestFirst)) {
    const trip = tripOf(t);
    if (trip === null) continue;
    const rows = byKey.get(tripKey(trip));
    if (rows) rows.push(t); else byKey.set(tripKey(trip), [t]);
  }
  return [...byKey.values()].map(rows => summarise(rows, currency));
}

export interface TripCandidate {
  transaction: TransactionRow;
  /** The other trip it is in now, which adding it would take it out of. */
  otherTrip: string | null;
  /** Whether it starts ticked: not when it is in another trip, or is a subscription or instalment. */
  suggested: boolean;
}

/** Spending and refunds from day `from` to day `to` (both included) that could be added to the trip, newest first. */
export function tripCandidates(transactions: readonly TransactionRow[], name: string, from: string, to: string): TripCandidate[] {
  return transactions
    .filter(t => {
      if (t.direction !== 'expense' && t.direction !== 'refund') return false;
      const day = formatLocalDate(new Date(t.occurred_at));
      return day >= from && day <= to && !isSameTrip(tripOf(t), name);
    })
    .sort(newestFirst)
    .map(transaction => {
      const otherTrip = tripOf(transaction);
      return { transaction, otherTrip, suggested: otherTrip === null && transaction.recurring_id === null };
    });
}
