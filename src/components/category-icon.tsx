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

/** A colored glyph on a faint tint of the same color, in the style of Linear's project icons. */
export function CategoryIcon({ category, size = 28 }: { category?: CategoryRow | null; size?: number }) {
  const Icon = ICONS[category?.icon ?? 'Tag'] ?? Tag;
  const color = categoryColor(category);
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-md"
      style={{ width: size, height: size, backgroundColor: `${color}1F` }}
      aria-hidden
    >
      <Icon size={Math.round(size * 0.55)} color={color} strokeWidth={2} />
    </span>
  );
}
