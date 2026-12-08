import type { CategoryRow, CategoryType } from '@/core/types';

/**
 * Default categories.
 * `icon` is a lucide-react icon name resolved in src/components/category-icon.tsx.
 */
const DEFAULTS: [id: string, name: string, icon: string, color: string, type: CategoryType][] = [
  ['groceries', 'Groceries', 'ShoppingBasket', '#5DD49B', 'expense'],
  ['dining', 'Dining', 'UtensilsCrossed', '#FFAC76', 'expense'],
  ['transport', 'Transport', 'Car', '#89C4F5', 'expense'],
  ['fuel', 'Fuel', 'Fuel', '#F4C76F', 'expense'],
  ['shopping', 'Shopping', 'ShoppingBag', '#EE9CBD', 'expense'],
  ['electronics', 'Electronics', 'Smartphone', '#7FB8E6', 'expense'],
  ['clothing', 'Clothing & Fashion', 'Shirt', '#E7A3D7', 'expense'],
  ['home', 'Home & Hardware', 'Hammer', '#D9BB96', 'expense'],
  ['pharmacy', 'Pharmacy', 'Pill', '#7FD6C2', 'expense'],
  ['healthcare', 'Healthcare', 'Stethoscope', '#8DDCCC', 'expense'],
  ['personal_care', 'Personal Care & Fitness', 'Sparkles', '#F2B8A2', 'expense'],
  ['telecom', 'Telecom', 'Wifi', '#9AA8F5', 'expense'],
  ['utilities', 'Utilities', 'Zap', '#B5A6F5', 'expense'],
  ['insurance', 'Insurance', 'ShieldCheck', '#A7C7A0', 'expense'],
  ['travel', 'Travel', 'Plane', '#7CCFE8', 'expense'],
  ['education', 'Education', 'BookOpen', '#9ABFFF', 'expense'],
  ['subscriptions', 'Subscriptions', 'Repeat', '#D5ACDF', 'expense'],
  ['entertainment', 'Entertainment', 'Clapperboard', '#FA9286', 'expense'],
  ['bnpl', 'Buy now, pay later', 'CalendarClock', '#F2A7C3', 'expense'],
  ['fees', 'Fees & Charges', 'Receipt', '#C9B37E', 'expense'],
  ['rent', 'Rent', 'House', '#D2B48C', 'expense'],
  ['other', 'Other', 'LayoutGrid', '#B7B8C1', 'expense'],
  ['uncategorized', 'Misc', 'Tag', '#AD9FF4', 'expense'],
  ['salary', 'Salary', 'Briefcase', '#61D995', 'income'],
  ['income', 'Other income', 'CirclePlus', '#89D9D1', 'income'],
  ['transfer', 'Transfer', 'ArrowLeftRight', '#A3AFF7', 'transfer'],
];

export const DEFAULT_CATEGORIES: CategoryRow[] = DEFAULTS.map(([id, name, icon, color, type]) => ({
  id: `system.${id}`, name, icon, color, type, parent_id: null, is_system: 1, is_archived: 0,
  created_at: '2026-01-01T00:00:00.000Z', updated_at: '2026-01-01T00:00:00.000Z',
}));
