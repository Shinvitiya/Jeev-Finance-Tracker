'use client';

import { ChevronUp } from 'lucide-react';
import { useState } from 'react';
import { rankCategories, shortCategories } from '@/core/category-order';
import type { CategoryRow } from '@/core/types';
import { CategoryIcon } from './category-icon';
import { useFinance } from './finance-provider';

/** Two rows of four, the last place being the way to the rest. */
const SHORT_COUNT = 7;
const tileClass = 'flex min-w-0 flex-col items-center gap-1.5 rounded-2xl px-1 pb-2 pt-2.5 text-center transition-colors';
const nameClass = 'line-clamp-2 min-h-[26px] w-full text-[11px] leading-[13px]';

/**
 * Categories as pictures to pick from, the ones used most first and the rest behind "All". Tapping a selected one again lets go
 * of it. `none` says what having nothing selected means.
 */
export function CategoryPicker({ label, none, categories, selected, onToggle, onClear }: {
  label: string; none: string; categories: CategoryRow[]; selected: string[]; onToggle: (id: string) => void; onClear: () => void;
}) {
  const { transactions } = useFinance();
  const [open, setOpen] = useState(false);
  const ranked = rankCategories(categories, transactions);
  const folds = ranked.length > SHORT_COUNT + 1;
  const shown = folds && !open ? shortCategories(ranked, selected, SHORT_COUNT) : ranked;
  const hidden = ranked.filter(c => !shown.includes(c));

  return (
    <div role="group" aria-label={label}>
      <div className="mb-1.5 flex h-5 items-center justify-between px-0.5 text-[12px]">
        <span className="font-medium text-subtle">{label}</span>
        {selected.length ? <button type="button" onClick={onClear} className="-my-2 -mr-2 px-2 py-2 font-medium text-muted hover:text-ink">Clear</button> : <span className="text-subtle">{none}</span>}
      </div>
      <div className="grid grid-cols-4 gap-1">
        {shown.map(c => {
          const on = selected.includes(c.id);
          return (
            <button key={c.id} type="button" onClick={() => onToggle(c.id)} aria-pressed={on} className={`${tileClass} ${on ? 'bg-ink text-background' : 'text-muted hover:text-ink active:bg-surface'}`}>
              <CategoryIcon category={c} size={44} />
              <span className={`${nameClass} ${on ? 'font-medium' : ''}`}>{c.name}</span>
            </button>
          );
        })}
        {folds ? (
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className={`${tileClass} text-muted hover:text-ink active:bg-surface`}>
            <span aria-hidden className="flex size-11 items-center justify-center rounded-xl bg-surface">
              {open ? <ChevronUp size={18} /> : <span className="grid grid-cols-2 gap-0.5">{hidden.slice(0, 4).map(c => <CategoryIcon key={c.id} category={c} size={17} />)}</span>}
            </span>
            <span className={nameClass}>{open ? 'Show fewer' : `All ${ranked.length}`}</span>
          </button>
        ) : null}
      </div>
    </div>
  );
}
