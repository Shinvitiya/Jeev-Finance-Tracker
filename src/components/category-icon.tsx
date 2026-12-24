import type { CategoryRow } from '@/core/types';
import { CATEGORY_ART } from './category-art';

const NO_CATEGORY = '#8A8F98';

export function categoryColor(category?: CategoryRow | null): string {
  return category?.color ?? NO_CATEGORY;
}

/** The category's picture on a tile tinted with its colour, the same colour its bars use in charts. */
export function CategoryIcon({ category, size = 28 }: { category?: CategoryRow | null; size?: number }) {
  const color = categoryColor(category);
  const picture = Math.round(size * 0.72);
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.28), color, backgroundColor: `color-mix(in oklab, ${color} 26%, #161616)` }}
      aria-hidden
    >
      <svg viewBox="0 0 32 32" width={picture} height={picture}>{CATEGORY_ART[category?.icon ?? ''] ?? CATEGORY_ART.misc}</svg>
    </span>
  );
}
