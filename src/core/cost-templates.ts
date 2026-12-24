import { newTransactionRow } from './new-transaction';
import { localDate } from './summary';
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

const fold = (text: string) => text.trim().toLowerCase();

/**
 * Templates with the most used first, then the most recently used, then by name. A template isn't marked on what it logs, so a
 * use is a day with an expense for everything in it. That also counts days logged by hand, which are just as good a sign.
 */
export function rankTemplates(templates: readonly CostTemplateRow[], transactions: readonly TransactionRow[]): CostTemplateRow[] {
  const days = new Map<string, Set<string>>();
  for (const t of transactions) {
    if (t.direction !== 'expense') continue;
    const day = localDate(t.occurred_at);
    const merchants = days.get(day) ?? new Set();
    merchants.add(fold(t.merchant));
    days.set(day, merchants);
  }
  return templates.map(template => {
    const needed = parseItems(template.items_json).map(item => fold(item.merchant));
    const used = needed.length ? [...days].filter(([, merchants]) => needed.every(name => merchants.has(name))).map(([day]) => day).sort() : [];
    return { template, uses: used.length, last: used.at(-1) ?? '' };
  }).sort((a, b) => b.uses - a.uses || b.last.localeCompare(a.last) || a.template.name.localeCompare(b.template.name)).map(entry => entry.template);
}

/** The templates whose name, expenses or notes contain every word typed, in the order given. */
export function searchTemplates(templates: readonly CostTemplateRow[], search: string): CostTemplateRow[] {
  const words = fold(search).split(/\s+/).filter(Boolean);
  return templates.filter(template => {
    const text = fold([template.name, ...parseItems(template.items_json).flatMap(item => [item.merchant, item.note ?? ''])].join(' '));
    return words.every(word => text.includes(word));
  });
}
