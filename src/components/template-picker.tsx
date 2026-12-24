'use client';

import { ChevronLeft, ChevronRight, Layers, Plus, Search, X } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { itemsSummary, itemsTotal, parseItems, rankTemplates, searchTemplates } from '@/core/cost-templates';
import type { CostTemplateRow } from '@/core/types';
import { CategoryIcon } from './category-icon';
import { useFinance } from './finance-provider';
import { Card, Money } from './ui';

/** Up to this many fit on a screen, so there is nothing to search for. */
const SEARCH_FROM = 7;

/** A template in a list: up to `icons` of the categories in it, its name over what it logs, and the total. */
export function TemplateSummary({ template, icons = 3 }: { template: CostTemplateRow; icons?: number }) {
  const { categories } = useFinance();
  const items = parseItems(template.items_json);
  const pictured = [...new Set(items.map(item => item.category_id))].slice(0, icons).map(id => categories.find(c => c.id === id));
  const summary = itemsSummary(items);
  return (
    <>
      <span className="flex -space-x-1">
        {pictured.map((category, i) => <span key={category?.id ?? i} className="rounded-lg ring-2 ring-surface"><CategoryIcon category={category} size={28} /></span>)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-ink">{template.name}</span>
        <span className="block truncate text-xs text-muted">{summary === template.name ? pictured[0]?.name ?? 'No category' : summary}</span>
      </span>
      <Money minor={itemsTotal(items)} currency={template.currency} className="text-sm font-medium" />
    </>
  );
}

const line = 'flex h-12 w-full items-center gap-3 rounded-xl bg-surface px-3 text-left text-sm transition-colors active:bg-surface-alt';

/** One line at the top of a new transaction, however many templates there are: the way to the list, or the template picked from it. */
export function TemplateLine({ picked, onOpen, onClear }: { picked?: CostTemplateRow; onOpen: () => void; onClear: () => void }) {
  const { categories, costTemplates } = useFinance();
  if (picked) {
    return (
      <div className="mb-5 flex gap-2">
        <button type="button" onClick={onOpen} className={`${line} min-w-0 flex-1`}>
          <CategoryIcon category={categories.find(c => c.id === parseItems(picked.items_json)[0]?.category_id)} size={24} />
          <span className="min-w-0 flex-1 truncate font-medium text-ink">{picked.name}</span>
          <span className="shrink-0 text-muted">Change</span>
        </button>
        <button type="button" onClick={onClear} aria-label="Stop using this template" className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-surface text-muted hover:text-ink"><X size={18} /></button>
      </div>
    );
  }
  const content = (label: string, count?: number) => (
    <>
      <Layers size={16} className="shrink-0 text-muted" />
      <span className="flex-1 text-ink">{label}</span>
      {count ? <span className="tabular-nums text-muted">{count}</span> : null}
      <ChevronRight size={16} className="shrink-0 text-subtle" />
    </>
  );
  return costTemplates.length
    ? <button type="button" onClick={onOpen} className={`${line} mb-5`}>{content('Use a template', costTemplates.length)}</button>
    : <Link href="/templates/new" className={`${line} mb-5`}>{content('Make a template')}</Link>;
}

/** Every template to choose from, the most used first, with a search once there are too many to take in at a glance. */
export function TemplatePicker({ onPick, onBack }: { onPick: (id: string) => void; onBack: () => void }) {
  const { costTemplates, transactions } = useFinance();
  const [search, setSearch] = useState('');
  const ranked = useMemo(() => rankTemplates(costTemplates, transactions), [costTemplates, transactions]);
  const shown = searchTemplates(ranked, search);
  return (
    <div className="animate-[fade-up_.22s_cubic-bezier(.2,.8,.2,1)]">
      <button type="button" onClick={onBack} className="-ml-1 -mt-2 mb-2 flex h-9 items-center gap-0.5 text-sm text-muted"><ChevronLeft size={16} />Back to one transaction</button>
      {costTemplates.length >= SEARCH_FROM ? (
        <label className="mb-3 flex h-11 items-center gap-2 rounded-xl border border-transparent bg-surface px-3 text-muted focus-within:border-ink/30">
          <Search size={15} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Template or what’s in it" aria-label="Search templates" className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-subtle" />
        </label>
      ) : null}
      <Card className="px-4 py-1">
        {shown.map(template => (
          <button key={template.id} type="button" onClick={() => onPick(template.id)} className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-surface-alt active:bg-surface-alt">
            {/* One icon each, so the names line up and a long list is quick to run down. */}
            <TemplateSummary template={template} icons={1} />
          </button>
        ))}
        {shown.length ? null : <p className="py-4 text-sm text-muted">No template matches “{search.trim()}”</p>}
      </Card>
      <Link href="/templates/new" className="mt-3 flex h-11 items-center justify-center gap-1.5 rounded-xl bg-surface-alt text-sm font-medium text-ink transition-transform active:scale-[.98]"><Plus size={16} />New template</Link>
    </div>
  );
}
