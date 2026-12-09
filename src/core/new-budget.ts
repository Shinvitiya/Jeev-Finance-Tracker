import { parseMoney } from './money';
import type { BudgetCategoryRow, BudgetRecurrence, BudgetRow } from './types';

export interface NewBudgetInput {
  name: string;
  /** The limit as typed, like "50,000" or "50000.00". */
  limit: string;
  recurrence: BudgetRecurrence;
  /** The categories this budget counts. Empty means every expense counts. */
  categoryIds: string[];
}

export type NewBudgetResult =
  | { ok: true; budget: BudgetRow; links: BudgetCategoryRow[] }
  | { ok: false; error: string };

const pad = (n: number) => String(n).padStart(2, '0');

/** The local calendar date (YYYY-MM-DD) the first period starts on: this month, this week (Monday) or this year. */
export function budgetStartDate(recurrence: BudgetRecurrence, now: Date): string {
  const year = now.getFullYear();
  if (recurrence === 'yearly') return `${year}-01-01`;
  if (recurrence === 'weekly') {
    const monday = new Date(year, now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
    return `${monday.getFullYear()}-${pad(monday.getMonth() + 1)}-${pad(monday.getDate())}`;
  }
  return `${year}-${pad(now.getMonth() + 1)}-01`;
}

/** Checks the form and builds the budget row and its category links. An edit keeps its id, start date and creation time. */
export function buildBudget(input: NewBudgetInput, id: string, now: Date, existing?: BudgetRow): NewBudgetResult {
  const name = input.name.trim();
  if (!name) return { ok: false, error: 'Enter a name for the budget' };

  const limit = parseMoney(input.limit);
  if (limit == null || limit <= 0) return { ok: false, error: 'Enter a limit greater than zero, like 50000.00' };

  const stamp = now.toISOString();
  const keepsStart = existing && existing.recurrence === input.recurrence;
  const budget: BudgetRow = {
    id, name, limit_minor: limit, currency: existing?.currency ?? 'LKR', recurrence: input.recurrence,
    start_date: keepsStart ? existing.start_date : budgetStartDate(input.recurrence, now),
    end_date: existing?.end_date ?? null, is_active: existing?.is_active ?? 1, rollover: existing?.rollover ?? 0,
    created_at: existing?.created_at ?? stamp, updated_at: stamp,
  };
  const links = [...new Set(input.categoryIds)].map(category_id => ({ budget_id: id, category_id }));
  return { ok: true, budget, links };
}

/** The data with this budget saved: its row replaced or added, and its category links swapped for the new ones. */
export function withBudget<T extends { budgets: BudgetRow[]; budgetCategories: BudgetCategoryRow[] }>(data: T, budget: BudgetRow, links: BudgetCategoryRow[]): T {
  const exists = data.budgets.some(b => b.id === budget.id);
  return {
    ...data,
    budgets: exists ? data.budgets.map(b => (b.id === budget.id ? budget : b)) : [...data.budgets, budget],
    budgetCategories: [...data.budgetCategories.filter(link => link.budget_id !== budget.id), ...links],
  };
}

/** The data without this budget or its category links. */
export function withoutBudget<T extends { budgets: BudgetRow[]; budgetCategories: BudgetCategoryRow[] }>(data: T, id: string): T {
  return { ...data, budgets: data.budgets.filter(b => b.id !== id), budgetCategories: data.budgetCategories.filter(link => link.budget_id !== id) };
}
