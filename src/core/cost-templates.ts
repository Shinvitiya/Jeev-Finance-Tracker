import { newTransactionRow } from './new-transaction';
import type { CostTemplateItem, CostTemplateRow, TransactionRow } from './types';

/** The expenses stored in a template. Anything malformed is dropped rather than breaking the screen. */
export function parseItems(json: string): CostTemplateItem[] {
  try {
    const list: unknown = JSON.parse(json);
    if (!Array.isArray(list)) return [];
    return list.filter((i): i is CostTemplateItem => !!i && typeof i === 'object' && typeof (i as CostTemplateItem).merchant === 'string' && Number.isSafeInteger((i as CostTemplateItem).amount_minor))
      .map(i => ({ merchant: i.merchant, amount_minor: i.amount_minor, category_id: i.category_id ?? null, note: i.note ?? null }));
  } catch { return []; }
}

export function itemsTotal(items: readonly CostTemplateItem[]): number {
  return items.reduce((total, item) => total + item.amount_minor, 0);
}

/** What a template holds in one line, such as "Bus, Bus, Gummy bears". */
export function itemsSummary(items: readonly CostTemplateItem[]): string {
  return items.map(item => item.merchant).join(', ');
}

export interface CostTemplateInput {
  name: string;
  currency: string;
  accountId: string | null;
  /** An item without a name of its own takes the template's, so "Trip to uni, 400" needs only a name and an amount. */
  items: CostTemplateItem[];
}

/** What is wrong with the details, in words for the form, or null when they can be saved. */
export function costTemplateProblem(input: CostTemplateInput): string | null {
  if (!input.name.trim()) return 'Enter a name for the template';
  if (!input.items.length) return 'Add at least one expense';
  if (input.items.some(item => !Number.isSafeInteger(item.amount_minor) || item.amount_minor <= 0)) return 'Every expense needs an amount greater than zero';
  return null;
}

/** A template row from what the form collected. Editing keeps when it was made. */
export function buildCostTemplate(input: CostTemplateInput, id: string, now: string, existing?: CostTemplateRow): CostTemplateRow {
  const name = input.name.trim();
  const items = input.items.map((item): CostTemplateItem => ({
    merchant: item.merchant.trim() || name, amount_minor: item.amount_minor, category_id: item.category_id, note: item.note?.trim() || null,
  }));
  return { id, name, currency: input.currency, account_id: input.accountId, items_json: JSON.stringify(items), created_at: existing?.created_at ?? now, updated_at: now };
}

/**
 * The expenses logging a template adds. Each is a millisecond after the one before it, so Activity keeps them in the
 * template's order.
 */
export function templateTransactions(
  items: readonly CostTemplateItem[],
  input: { currency: string; accountId: string | null; bankName: string | null; at: string },
  makeId: (index: number) => string,
): TransactionRow[] {
  const start = Date.parse(input.at);
  return items.map((item, i) => newTransactionRow({
    id: makeId(i), direction: 'expense', amountMinor: item.amount_minor, currency: input.currency, merchant: item.merchant,
    accountId: input.accountId, categoryId: item.category_id, notes: item.note, bankName: input.bankName, at: new Date(start + i).toISOString(),
  }));
}
