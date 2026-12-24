import type { CategoryRow, TransactionRow } from './types';

/** The categories with the ones used most first. Those used equally, or never, keep the order they were given in. */
export function rankCategories(categories: readonly CategoryRow[], transactions: readonly TransactionRow[]): CategoryRow[] {
  const uses = new Map<string, number>();
  for (const t of transactions) if (t.category_id && t.review_status === 'confirmed') uses.set(t.category_id, (uses.get(t.category_id) ?? 0) + 1);
  return [...categories].sort((a, b) => (uses.get(b.id) ?? 0) - (uses.get(a.id) ?? 0));
}

/**
 * The few to show before all of them are opened: the first `count`, except that anything selected is always among them, taking
 * the place of the last ones that aren't. The order never changes, so tiles don't jump about.
 */
export function shortCategories(ranked: readonly CategoryRow[], selected: readonly string[], count: number): CategoryRow[] {
  const chosen = ranked.filter(c => selected.includes(c.id));
  const others = ranked.filter(c => !selected.includes(c.id)).slice(0, Math.max(0, count - chosen.length));
  const shown = new Set([...chosen, ...others].map(c => c.id));
  return ranked.filter(c => shown.has(c.id));
}
