import type { CategoryRow, CategoryType } from '@/core/types';

/**
 * Default categories.
 * `icon` names the category's picture in src/components/category-art.tsx. `color` is the picture's main colour, and is used
 * wherever the category appears in a chart, so the two are recognised as the same thing.
 */
const DEFAULTS: [id: string, name: string, icon: string, color: string, type: CategoryType][] = [
  ['groceries', 'Groceries', 'groceries', '#4CB963', 'expense'],
  ['dining', 'Dining', 'dining', '#F28C38', 'expense'],
  ['transport', 'Transport', 'transport', '#3B9EF5', 'expense'],
  ['fuel', 'Fuel', 'fuel', '#F2B134', 'expense'],
  ['shopping', 'Shopping', 'shopping', '#EC5FA0', 'expense'],
  ['electronics', 'Electronics', 'electronics', '#8E9BB3', 'expense'],
  ['clothing', 'Clothing & Fashion', 'clothing', '#C65BD6', 'expense'],
  ['home', 'Home & Hardware', 'home', '#C98A4B', 'expense'],
  ['pharmacy', 'Pharmacy', 'pharmacy', '#1FB5A3', 'expense'],
  ['healthcare', 'Healthcare', 'healthcare', '#F2777F', 'expense'],
  ['personal_care', 'Personal Care & Fitness', 'personal_care', '#FF8A65', 'expense'],
  ['telecom', 'Telecom', 'telecom', '#7C6CF2', 'expense'],
  ['utilities', 'Utilities', 'utilities', '#FFD84A', 'expense'],
  ['insurance', 'Insurance', 'insurance', '#5C7CFA', 'expense'],
  ['travel', 'Travel', 'travel', '#4FC3E8', 'expense'],
  ['education', 'Education', 'education', '#9CCB3B', 'expense'],
  ['subscriptions', 'Subscriptions', 'subscriptions', '#A66BF0', 'expense'],
  ['entertainment', 'Entertainment', 'entertainment', '#E8505B', 'expense'],
  ['bnpl', 'Buy now, pay later', 'bnpl', '#F59AC0', 'expense'],
  ['fees', 'Fees & Charges', 'fees', '#D9CDB4', 'expense'],
  ['rent', 'Rent', 'rent', '#D2694A', 'expense'],
  ['other', 'Other', 'other', '#A89F92', 'expense'],
  ['uncategorized', 'Misc', 'misc', '#8F8BA8', 'expense'],
  ['salary', 'Salary', 'salary', '#4FD18D', 'income'],
  ['income', 'Other income', 'income', '#E8C547', 'income'],
  ['transfer', 'Transfer', 'transfer', '#7AA2FF', 'transfer'],
];

export const DEFAULT_CATEGORIES: CategoryRow[] = DEFAULTS.map(([id, name, icon, color, type]) => ({
  id: `system.${id}`, name, icon, color, type, parent_id: null, is_system: 1, is_archived: 0,
  created_at: '2026-01-01T00:00:00.000Z', updated_at: '2026-01-01T00:00:00.000Z',
}));
