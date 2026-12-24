import type { Direction, TransactionRow } from './types';

/** An earlier transaction offered while a new one is being typed. */
export interface PastTransaction {
  merchant: string;
  note: string | null;
  amountMinor: number;
  categoryId: string | null;
  accountId: string | null;
  /** How many times it has been logged. */
  uses: number;
}

export interface SuggestionQuery {
  direction: Direction;
  /** The amount typed so far, or null when there is none yet. */
  amountMinor: number | null;
  /** The name typed so far. */
  merchant: string;
  /** The note typed so far, so the suggestion already filled in isn't offered again. */
  note: string;
}

const fold = (text: string | null) => (text ?? '').trim().toLowerCase();

/**
 * Earlier transactions that fit what has been typed. An amount offers what you have spent exactly that on, and a name offers
 * the ones whose name contains it, at whatever amount they last were; with both, a matching name comes first when the amount
 * matches too. Repeats of the same name and note are one suggestion, filled in as you last logged it. The most used come first,
 * then the most recent. Nothing typed offers nothing.
 */
export function suggestTransactions(transactions: readonly TransactionRow[], query: SuggestionQuery, limit = 5): PastTransaction[] {
  const name = fold(query.merchant);
  const amount = query.amountMinor || null;
  if (!name && amount == null) return [];

  const groups = new Map<string, { item: PastTransaction; at: string; exact: boolean }>();
  for (const t of transactions) {
    // Only what the person has confirmed, in rupees like the form. Card payments between accounts have no vendor.
    if (t.direction !== query.direction || t.review_status !== 'confirmed' || t.currency !== 'LKR' || t.transfer_account_id) continue;
    const merchant = t.merchant.trim();
    if (!merchant || (name && !fold(merchant).includes(name))) continue;
    const exact = amount != null && t.amount_minor === amount;
    if (!name && !exact) continue;
    if (fold(merchant) === name && fold(t.notes) === fold(query.note) && amount != null) continue;

    const key = JSON.stringify([fold(merchant), fold(t.notes)]);
    const found = groups.get(key);
    // The amount typed decides which copy to fill in from; otherwise it is the latest one.
    const better = !found || (exact && !found.exact) || (exact === found.exact && t.occurred_at > found.at);
    const uses = (found?.item.uses ?? 0) + 1;
    if (better) {
      groups.set(key, {
        item: { merchant, note: t.notes?.trim() || null, amountMinor: t.amount_minor, categoryId: t.category_id, accountId: t.account_id, uses },
        at: t.occurred_at, exact,
      });
    } else found.item.uses = uses;
  }
  return [...groups.values()]
    .sort((a, b) => Number(b.exact) - Number(a.exact) || b.item.uses - a.item.uses || b.at.localeCompare(a.at))
    .slice(0, limit).map(group => group.item);
}
