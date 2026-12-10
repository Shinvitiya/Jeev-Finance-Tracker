import { MERCHANT_DIRECTORY } from './merchant-directory';
import type { TransactionRow } from './types';

export interface Vendor {
  name: string;
  /** The category last used with this vendor, or the directory's for a built-in one. */
  categoryId: string | null;
  /** How many of your own expenses went to it. Zero for a built-in vendor you have not used yet. */
  uses: number;
}

/** The vendors you have paid, most used first, named as you last wrote them. */
export function usedVendors(transactions: readonly TransactionRow[]): Vendor[] {
  const byName = new Map<string, { vendor: Vendor; at: string }>();
  for (const t of transactions) {
    if (t.direction !== 'expense' || t.review_status !== 'confirmed') continue;
    const name = t.merchant.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    const found = byName.get(key);
    if (!found) { byName.set(key, { vendor: { name, categoryId: t.category_id, uses: 1 }, at: t.occurred_at }); continue; }
    found.vendor.uses += 1;
    if (t.occurred_at > found.at) {
      found.at = t.occurred_at;
      found.vendor.name = name;
      if (t.category_id) found.vendor.categoryId = t.category_id;
    }
  }
  return [...byName.values()].map(v => v.vendor).sort((a, b) => b.uses - a.uses || a.name.localeCompare(b.name));
}

/**
 * Vendors to offer under a name field. Yours come first, then the built-in directory. With nothing typed it offers the ones you
 * use most, topped up with well known subscriptions, and once you type it offers whatever contains your text. A vendor that
 * is exactly what you typed is left out, since there is nothing left to pick.
 */
export function suggestVendors(transactions: readonly TransactionRow[], query: string, limit = 6): Vendor[] {
  const text = query.trim().toLowerCase();
  const mine = usedVendors(transactions);
  const taken = new Set(mine.map(v => v.name.toLowerCase()));
  const builtIn = MERCHANT_DIRECTORY.filter(e => !taken.has(e.name.toLowerCase()));
  if (!text) {
    const subscriptions = builtIn.filter(e => e.categoryId === 'system.subscriptions').map(e => ({ name: e.name, categoryId: e.categoryId, uses: 0 }));
    return [...mine, ...subscriptions].slice(0, limit);
  }
  const known = [
    ...mine.filter(v => v.name.toLowerCase().includes(text)),
    ...builtIn.filter(e => e.name.toLowerCase().includes(text) || e.patterns.some(p => p.toLowerCase().includes(text)))
      .map(e => ({ name: e.name, categoryId: e.categoryId, uses: 0 })),
  ];
  // Names that begin with the text first, keeping the order above otherwise (Array.sort is stable).
  const starts = (v: Vendor) => (v.name.toLowerCase().startsWith(text) ? 0 : 1);
  return known.filter(v => v.name.toLowerCase() !== text).sort((a, b) => starts(a) - starts(b)).slice(0, limit);
}
