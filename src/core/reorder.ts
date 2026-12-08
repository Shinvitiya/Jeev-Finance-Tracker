/** A copy of `items` with the item at `from` moved to index `to`. Out-of-range indexes are clamped; the input is untouched. */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  const result = [...items];
  if (from < 0 || from >= result.length) return result;
  const target = Math.min(Math.max(to, 0), result.length - 1);
  const [item] = result.splice(from, 1);
  result.splice(target, 0, item);
  return result;
}

/**
 * Puts `items` in the order of `ids`. Items whose id isn't listed keep their relative order after the listed ones, and
 * ids that match nothing are ignored, so a stale list can't lose or duplicate an item.
 */
export function orderByIds<T extends { id: string }>(items: readonly T[], ids: readonly string[]): T[] {
  const rank = new Map<string, number>();
  ids.forEach((id, index) => { if (!rank.has(id)) rank.set(id, index); });
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => (rank.get(a.item.id) ?? Infinity) - (rank.get(b.item.id) ?? Infinity) || a.index - b.index)
    .map(entry => entry.item);
}
