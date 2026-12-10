'use client';

import { X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { use, useState } from 'react';
import { newId } from '@/core/ids';
import { buildBudget } from '@/core/new-budget';
import type { BudgetRecurrence, BudgetRow } from '@/core/types';
import { CategoryIcon } from './category-icon';
import { useFinance } from './finance-provider';
import { useSwipeToClose } from './swipe-to-close';
import { TabLink } from './tab-history';
import { useConfirm } from './confirm-dialog';
import { Screen } from './ui';

const REPEATS: { value: BudgetRecurrence; label: string }[] = [
  { value: 'weekly', label: 'Every week' }, { value: 'monthly', label: 'Every month' }, { value: 'yearly', label: 'Every year' },
];

function Label({ children }: { children: React.ReactNode }) {
  return <p className="mb-1.5 px-0.5 text-[12px] font-medium text-subtle">{children}</p>;
}

function Chip({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={selected}
      className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[13px] transition-colors ${selected ? 'border-accent/70 bg-surface-alt text-ink' : 'border-line bg-surface text-muted hover:text-ink'}`}>
      {children}
    </button>
  );
}

const inputClass = 'mb-5 w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-[14px] text-ink outline-none placeholder:text-subtle focus:border-accent';

export function BudgetForm({ existing }: { existing?: BudgetRow }) {
  const router = useRouter();
  const { budgetCategories, categories, saveBudget, deleteBudget } = useFinance();
  const { confirm, dialog } = useConfirm();
  const [name, setName] = useState(existing?.name ?? '');
  const [limit, setLimit] = useState(existing ? (existing.limit_minor / 100).toFixed(2) : '');
  const [recurrence, setRecurrence] = useState<BudgetRecurrence>(existing?.recurrence ?? 'monthly');
  const [categoryIds, setCategoryIds] = useState<string[]>(() => (existing ? budgetCategories.filter(l => l.budget_id === existing.id).map(l => l.category_id) : []));
  const [error, setError] = useState<string | null>(null);
  const pickable = categories.filter(c => c.type === 'expense');

  // A sheet over the page it was opened from: swipe down to close it, as with the X.
  useSwipeToClose(() => router.back());

  function toggle(id: string) {
    setCategoryIds(current => (current.includes(id) ? current.filter(c => c !== id) : [...current, id]));
  }

  function save(event: React.FormEvent) {
    event.preventDefault();
    const id = existing?.id ?? newId();
    const result = buildBudget({ name, limit, recurrence, categoryIds }, id, new Date(), existing);
    if (!result.ok) return setError(result.error);
    saveBudget(result.budget, result.links);
    router.back();
  }

  function remove() {
    if (!existing) return;
    confirm({
      title: 'Delete this budget?', body: 'Your transactions are not affected.', confirmLabel: 'Delete', destructive: true,
      onConfirm: () => { deleteBudget(existing.id); router.back(); },
    });
  }

  return (
    <Screen>
      {dialog}
      {/* Grab handle, as on iOS sheets: says the sheet can be swiped down. */}
      <div aria-hidden className="mx-auto -mt-1 mb-2 h-[5px] w-9 rounded-full bg-subtle/50" />
      <header className="mb-5 flex h-11 items-center justify-between">
        <h1 className="text-[17px] font-semibold tracking-tight">{existing ? 'Edit budget' : 'New budget'}</h1>
        <button type="button" onClick={() => router.back()} aria-label="Close" className="flex size-8 items-center justify-center rounded-full bg-surface-alt hover:bg-line"><X size={16} /></button>
      </header>
      <form onSubmit={save} noValidate>
        <Label>Name</Label>
        <input value={name} onChange={e => setName(e.target.value)} placeholder="Groceries, Eating out…" autoFocus={!existing} className={inputClass} />

        <Label>Limit (LKR)</Label>
        <input inputMode="decimal" value={limit} onChange={e => setLimit(e.target.value)} placeholder="0.00" className={`${inputClass} font-mono text-[22px] font-medium tabular-nums`} />

        <Label>Resets</Label>
        <div className="mb-5 flex flex-wrap gap-2">{REPEATS.map(r => <Chip key={r.value} selected={recurrence === r.value} onClick={() => setRecurrence(r.value)}>{r.label}</Chip>)}</div>

        <Label>What it counts</Label>
        <div className="mb-2 flex flex-wrap gap-2">
          <Chip selected={categoryIds.length === 0} onClick={() => setCategoryIds([])}>All spending</Chip>
          {pickable.map(c => <Chip key={c.id} selected={categoryIds.includes(c.id)} onClick={() => toggle(c.id)}><CategoryIcon category={c} size={20} />{c.name}</Chip>)}
        </div>
        <p className="mb-5 px-0.5 text-[12px] leading-relaxed text-muted">Pick one or more categories, or leave it on All spending to count every expense.</p>

        {error ? <p role="alert" className="mb-4 text-[13px] text-expense">{error}</p> : null}
        <button type="submit" className="h-11 w-full rounded-lg bg-ink text-[14px] font-medium text-background transition-transform active:scale-[.98]">Save</button>
        {existing ? <button type="button" onClick={remove} className="mt-2 h-11 w-full text-[14px] font-medium text-expense">Delete budget</button> : null}
      </form>
    </Screen>
  );
}

export function EditBudget({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { budgets } = useFinance();
  const existing = budgets.find(b => b.id === id);
  if (!existing) {
    return (
      <Screen>
        <h1 className="mb-2 text-[17px] font-semibold">Budget not found</h1>
        <p className="mb-6 text-muted">It may have been deleted.</p>
        <TabLink href="/budgets" className="font-medium text-accent">Back to budgets</TabLink>
      </Screen>
    );
  }
  return <BudgetForm key={existing.id} existing={existing} />;
}
