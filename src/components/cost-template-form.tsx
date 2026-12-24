'use client';

import { ChevronDown, Pencil, Plus, X } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { use, useState } from 'react';
import { costTemplateProblem, itemsTotal, parseItems, type CostTemplateInput } from '@/core/cost-templates';
import { formatMoney, formatMoneyInput, parseMoney } from '@/core/money';
import type { CostTemplateRow } from '@/core/types';
import { usedVendors } from '@/core/vendors';
import { CategoryIcon } from './category-icon';
import { CategoryPicker } from './category-picker';
import { Collapse } from './collapse';
import { useConfirm } from './confirm-dialog';
import { CostTemplateLog } from './cost-template-log';
import { useFinance } from './finance-provider';
import { AccountChips, inputClass, Label, SheetHeader } from './form-parts';
import { useSwipeToClose } from './swipe-to-close';
import { TabLink } from './tab-history';
import { Screen } from './ui';

interface Line { key: number; merchant: string; amount: string; categoryId: string | null; note: string }
const fieldClass = 'w-full min-w-0 rounded-lg bg-surface-alt px-2.5 py-2 text-[14px] text-ink outline-none placeholder:text-subtle focus:ring-1 focus:ring-ink/30';

/** Makes a template or edits one. `onSaved` runs after saving; closing or deleting always leaves the sheet. */
export function CostTemplateForm({ existing, onSaved }: { existing?: CostTemplateRow; onSaved?: () => void }) {
  const router = useRouter();
  const { accounts, categories, transactions, saveCostTemplate, deleteCostTemplate } = useFinance();
  const { confirm, dialog } = useConfirm();
  const [name, setName] = useState(existing?.name ?? '');
  const [lines, setLines] = useState<Line[]>(() => existing
    ? parseItems(existing.items_json).map((item, key) => ({ key, merchant: item.merchant, amount: formatMoneyInput(item.amount_minor), categoryId: item.category_id, note: item.note ?? '' }))
    : [{ key: 0, merchant: '', amount: '', categoryId: null, note: '' }]);
  const [accountId, setAccountId] = useState<string | null>(existing ? existing.account_id : accounts.find(a => a.is_default)?.id ?? null);
  const [error, setError] = useState<string | null>(null);
  /** The expense whose category is being picked. */
  const [picking, setPicking] = useState<number | null>(null);
  const expenseCategories = categories.filter(c => c.type === 'expense' && !c.is_archived);

  useSwipeToClose(() => router.back());

  const change = (key: number, next: Partial<Line>) => setLines(current => current.map(line => (line.key === key ? { ...line, ...next } : line)));
  const addLine = () => setLines(current => [...current, { key: Math.max(-1, ...current.map(l => l.key)) + 1, merchant: '', amount: '', categoryId: null, note: '' }]);

  /** Fills in the category last used with this name, unless one has been picked. */
  function fillCategory(line: Line) {
    const typed = line.merchant.trim().toLowerCase();
    if (line.categoryId || !typed) return;
    const categoryId = usedVendors(transactions).find(v => v.name.toLowerCase() === typed)?.categoryId;
    if (categoryId && expenseCategories.some(c => c.id === categoryId)) change(line.key, { categoryId });
  }

  const input: CostTemplateInput = {
    name, accountId, currency: accounts.find(a => a.id === accountId)?.currency ?? existing?.currency ?? 'LKR',
    items: lines.map(line => ({ merchant: line.merchant, amount_minor: parseMoney(line.amount) ?? 0, category_id: line.categoryId, note: line.note })),
  };

  function save(event: React.FormEvent) {
    event.preventDefault();
    const problem = costTemplateProblem(input);
    if (problem) return setError(problem);
    saveCostTemplate(input, existing?.id);
    if (onSaved) onSaved(); else router.back();
  }

  function remove() {
    if (!existing) return;
    confirm({
      title: `Delete ${existing.name}?`, body: 'What you already logged with it stays in Activity.', confirmLabel: 'Delete', destructive: true,
      onConfirm: () => { deleteCostTemplate(existing.id); router.back(); },
    });
  }

  return (
    <Screen>
      {dialog}
      <SheetHeader title={existing ? 'Edit template' : 'New template'} onClose={() => router.back()} />
      <form onSubmit={save} onChange={() => setError(null)} noValidate>
        <Label htmlFor="template-name">Name</Label>
        <input id="template-name" value={name} onChange={e => setName(e.target.value)} placeholder="Trip to gym" autoFocus={!existing} className={inputClass} />

        <p className="mb-1.5 px-0.5 text-[12px] text-muted">Expenses</p>
        <ul className="space-y-2">
          {lines.map((line, index) => {
            const category = categories.find(c => c.id === line.categoryId);
            return (
            <li key={line.key} className="rounded-xl bg-surface p-2.5">
              <div className="flex items-center gap-2">
                <input value={line.merchant} onChange={e => change(line.key, { merchant: e.target.value })} onBlur={() => fillCategory(line)} aria-label={`Expense ${index + 1} name`} placeholder={lines.length === 1 && name.trim() ? name.trim() : 'Bus'} className={`${fieldClass} flex-1`} />
                <input inputMode="decimal" value={line.amount} onChange={e => change(line.key, { amount: e.target.value })} aria-label={`Expense ${index + 1} amount`} placeholder="0.00" className={`${fieldClass} max-w-28 text-right font-mono tabular-nums`} />
                {lines.length > 1 ? (
                  <button type="button" onClick={() => setLines(current => current.filter(l => l.key !== line.key))} aria-label={`Remove expense ${index + 1}`} className="flex size-8 shrink-0 items-center justify-center rounded-full text-subtle hover:text-ink"><X size={16} /></button>
                ) : null}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setPicking(picking === line.key ? null : line.key)} aria-expanded={picking === line.key} aria-label={`Expense ${index + 1} category, ${category?.name ?? 'none'}`} className="flex min-w-0 items-center gap-2 rounded-lg bg-surface-alt px-2 text-left text-[13px]">
                  {category ? <CategoryIcon category={category} size={22} /> : null}
                  <span className={`min-w-0 flex-1 truncate ${category ? 'text-ink' : 'text-subtle'}`}>{category?.name ?? 'Category'}</span>
                  <ChevronDown aria-hidden size={14} className={`shrink-0 text-subtle transition-transform ${picking === line.key ? 'rotate-180' : ''}`} />
                </button>
                <input value={line.note} onChange={e => change(line.key, { note: e.target.value })} aria-label={`Expense ${index + 1} note`} placeholder="Note (optional)" className={`${fieldClass} text-[13px]`} />
              </div>
              <Collapse open={picking === line.key}>
                <div className="pt-3">
                  <CategoryPicker label="Category" none="No category" categories={expenseCategories} selected={line.categoryId ? [line.categoryId] : []}
                    onToggle={id => { change(line.key, { categoryId: id === line.categoryId ? null : id }); setPicking(null); }} onClear={() => change(line.key, { categoryId: null })} />
                </div>
              </Collapse>
            </li>
            );
          })}
        </ul>
        <div className="mb-5 mt-2 flex items-center justify-between px-0.5">
          <button type="button" onClick={addLine} className="flex h-9 items-center gap-1.5 text-[13px] font-medium text-ink"><Plus size={15} />Add another expense</button>
          <span className="font-mono text-[13px] tabular-nums text-muted">{formatMoney(itemsTotal(input.items), input.currency)}</span>
        </div>

        <Label>Usually paid from</Label>
        <div className="mb-5"><AccountChips accounts={accounts.filter(a => !a.is_archived)} value={accountId} onChange={setAccountId} /></div>

        {error ? <p role="alert" className="mb-4 text-[13px] text-expense">{error}</p> : null}
        <button type="submit" className="h-11 w-full rounded-lg bg-ink text-[14px] font-medium text-background transition-transform active:scale-[.98]">{existing ? 'Save changes' : 'Save template'}</button>
        {existing ? <button type="button" onClick={remove} className="mt-2 h-11 w-full text-[14px] font-medium text-expense">Delete template</button> : null}
      </form>
    </Screen>
  );
}

function OpenTemplate({ template, onEdit }: { template: CostTemplateRow; onEdit: () => void }) {
  const router = useRouter();
  useSwipeToClose(() => router.back());
  return (
    <Screen>
      <SheetHeader title={template.name} onClose={() => router.back()} action={
        <button type="button" onClick={onEdit} aria-label="Edit template" className="flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-surface-alt px-3 text-[13px] font-medium text-ink hover:bg-line"><Pencil size={13} />Edit</button>
      } />
      <CostTemplateLog template={template} onLogged={() => router.back()} />
    </Screen>
  );
}

/** The link that opens a template ready to edit, rather than to log. */
export const editTemplateHref = (id: string) => `/templates/${id}?edit=1`;

/** A template opened from the list: ready to log, with editing one tap away. A link can also open it for editing (`?edit=1`). */
export function CostTemplateSheet({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { costTemplates } = useFinance();
  // Opened just to edit it, saving goes back to where the link was.
  const editOnly = useSearchParams().get('edit') === '1';
  const [editing, setEditing] = useState(editOnly);
  const template = costTemplates.find(t => t.id === id);
  if (!template) {
    return (
      <Screen>
        <h1 className="mb-2 text-[17px] font-medium">Template not found</h1>
        <p className="mb-6 text-muted">It may have been deleted.</p>
        <TabLink href="/settings" className="font-medium text-accent">Back to settings</TabLink>
      </Screen>
    );
  }
  return editing
    ? <CostTemplateForm existing={template} onSaved={editOnly ? undefined : () => setEditing(false)} />
    : <OpenTemplate template={template} onEdit={() => setEditing(true)} />;
}
