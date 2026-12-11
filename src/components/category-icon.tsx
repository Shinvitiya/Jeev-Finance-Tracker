import {
  ArrowLeftRight, BookOpen, Briefcase, CalendarClock, Car, CirclePlus, Clapperboard, Fuel, Hammer, House, LayoutGrid, type LucideIcon,
  Pill, Plane, Receipt, Repeat, Shirt, ShieldCheck, ShoppingBag, ShoppingBasket, Smartphone, Sparkles, Stethoscope,
  Tag, UtensilsCrossed, Wifi, Zap,
} from 'lucide-react';
import type { CategoryRow } from '@/core/types';

const ICONS: Record<string, LucideIcon> = {
  ArrowLeftRight, BookOpen, Briefcase, CalendarClock, Car, CirclePlus, Clapperboard, Fuel, Hammer, House, LayoutGrid, Pill, Plane,
  Receipt, Repeat, Shirt, ShieldCheck, ShoppingBag, ShoppingBasket, Smartphone, Sparkles, Stethoscope, Tag,
  UtensilsCrossed, Wifi, Zap,
};

export function categoryColor(category?: CategoryRow | null): string {
  return category?.color ?? '#8A8F98';
}

/** A quiet line glyph on a raised tile; the category colour lives in the bars and dots, not here. */
export function CategoryIcon({ category, size = 28 }: { category?: CategoryRow | null; size?: number }) {
  const Icon = ICONS[category?.icon ?? 'Tag'] ?? Tag;
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-[10px] bg-surface-alt"
      style={{ width: size, height: size }}
      aria-hidden
    >
      <Icon size={Math.round(size * 0.55)} className="text-ink/80" strokeWidth={1.5} />
    </span>
  );
}
