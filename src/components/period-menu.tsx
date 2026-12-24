'use client';

import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { monthTitle } from '@/core/calendar';
import { parseLocalDate, todayLocal } from '@/core/local-date';
import { periodLabel, periodOf, shiftPeriod, type Period, type PeriodUnit } from '@/core/period';
import { CalendarGrid } from './date-picker';
import { useFinance } from './finance-provider';
import { FilterNote, IconButton } from './ui';
import { useLeaving } from './use-leaving';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const UNITS: { unit: PeriodUnit; name: string }[] = [{ unit: 'day', name: 'Date' }, { unit: 'month', name: 'Month' }, { unit: 'year', name: 'Year' }];

/** The first and last dates worth offering: from the oldest transaction to today, or to the newest one if it is dated ahead. */
function useDateLimits() {
  const { transactions } = useFinance();
  return useMemo(() => {
    const today = todayLocal();
    let [first, last] = [today, today];
    for (const t of transactions) {
      const date = periodOf('day', new Date(t.occurred_at)).date;
      if (date < first) first = date;
      if (date > last) last = date;
    }
    return { first, today, last };
  }, [transactions]);
}

interface MenuProps {
  /** The period chosen, or null for any time. */
  period: Period | null;
  onChange: (period: Period) => void;
  /** Which kinds of period can be picked. With only one there is nothing to switch between. */
  units?: PeriodUnit[];
  /** Offers going back to any time. */
  onClear?: () => void;
  /** Lets days after today be picked when a transaction is dated there. */
  ahead?: boolean;
  /** Extra controls on either side of the button; the panel lines up with the right edge of them all. */
  before?: React.ReactNode;
  after?: React.ReactNode;
}

/** The time being looked at, opening a panel to pick a date, a month or a year. */
export function PeriodMenu({ period, onChange, units = ['day', 'month', 'year'], onClear, ahead = false, before, after }: MenuProps) {
  const { first, today, last } = useDateLimits();
  const latest = ahead ? last : today;
  const menu = useLeaving<true>(140);
  const open = menu.shown !== null && !menu.leaving;
  const { open: show, close: hide } = menu;
  const [unit, setUnit] = useState<PeriodUnit>(period?.unit ?? 'month');
  // The date whose month or year is on show, which moves on its own until something is picked.
  const [view, setView] = useState(period?.date ?? today);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) hide(); };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') hide(); };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, [open, hide]);

  function toggle() {
    // A year starts in January, but its months are picked from around now.
    if (!open) { setUnit(period?.unit ?? 'month'); setView(!period || periodOf(period.unit, today).date === period.date ? today : period.date); }
    if (open) hide(); else show(true);
  }

  function pick(next: Period) { onChange(next); hide(); }

  const year = Number(view.slice(0, 4));
  // Days are paged a month at a time and months a year at a time. Every year fits at once.
  const page: PeriodUnit = unit === 'day' ? 'month' : 'year';
  const nextPage = shiftPeriod(periodOf(page, view), 1).date;
  const lastYear = Number(latest.slice(0, 4));
  const firstYear = Math.min(Number(first.slice(0, 4)), lastYear - 2);
  const cell = (chosen: boolean) => `h-11 rounded-xl text-sm tabular-nums transition-colors disabled:opacity-30 ${chosen ? 'bg-ink font-medium text-background' : 'text-ink active:bg-surface-alt'}`;

  return (
    <div ref={root} className="relative flex items-center gap-1" data-no-swipe={open ? '' : undefined}>
      {before}
      <button type="button" aria-haspopup="dialog" aria-expanded={open} onClick={toggle}
        className={`flex h-9 items-center justify-center gap-1 whitespace-nowrap rounded-xl px-1 text-sm font-medium ${period ? 'text-ink' : 'text-muted'} ${after ? 'min-[360px]:min-w-28' : '-mr-1'}`}>
        {period ? periodLabel(period) : 'Any time'}<ChevronDown size={16} className={`text-muted transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      {after}
      {menu.shown ? (
        <div role="dialog" aria-label={units.length > 1 ? 'Choose a date, month or year' : 'Choose a month'}
          className={`absolute right-0 top-full z-30 mt-1 w-72 origin-top-right rounded-2xl border border-line bg-surface p-3 shadow-[0_16px_40px_rgba(0,0,0,.5)] ${menu.leaving ? 'pointer-events-none animate-[menu-out_.14s_ease-in_forwards]' : 'animate-[menu-in_.26s_cubic-bezier(.32,.72,0,1)]'}`}>
          {units.length > 1 ? (
            <div role="group" aria-label="Filter by" className="mb-3 grid grid-cols-3 rounded-xl bg-background p-1">
              {UNITS.map(u => (
                <button key={u.unit} type="button" aria-pressed={unit === u.unit} onClick={() => setUnit(u.unit)}
                  className={`h-8 rounded-lg text-sm transition-colors ${unit === u.unit ? 'bg-surface-alt font-medium text-ink' : 'text-muted hover:text-ink'}`}>{u.name}</button>
              ))}
            </div>
          ) : null}
          {unit !== 'year' ? (
            <div className="mb-2 flex items-center justify-between">
              <IconButton label={`Previous ${page}`} onClick={() => setView(shiftPeriod(periodOf(page, view), -1).date)}><ChevronLeft size={16} /></IconButton>
              <span className="text-sm font-medium tabular-nums" aria-live="polite">{unit === 'day' ? monthTitle(view) : year}</span>
              <IconButton label={`Next ${page}`} disabled={nextPage > latest} onClick={() => setView(nextPage)}><ChevronRight size={16} /></IconButton>
            </div>
          ) : null}
          {unit === 'day' ? (
            <CalendarGrid view={view} value={period?.unit === 'day' ? period.date : ''} latest={latest} onPick={date => pick(periodOf('day', date))} />
          ) : unit === 'month' ? (
            <div className="grid grid-cols-3 gap-1">
              {MONTHS.map((name, i) => {
                const month = periodOf('month', new Date(year, i, 1));
                const chosen = period?.unit === 'month' && period.date === month.date;
                return <button key={name} type="button" aria-pressed={chosen} disabled={month.date > latest} onClick={() => pick(month)} className={cell(chosen)}>{name}</button>;
              })}
            </div>
          ) : (
            <div className="grid max-h-56 grid-cols-3 gap-1 overflow-y-auto">
              {Array.from({ length: lastYear - firstYear + 1 }, (_, i) => firstYear + i).map(y => {
                const chosen = period?.unit === 'year' && period.date.startsWith(String(y));
                return <button key={y} type="button" aria-pressed={chosen} onClick={() => pick(periodOf('year', new Date(y, 0, 1)))} className={cell(chosen)}>{y}</button>;
              })}
            </div>
          )}
          {onClear && period ? (
            <div className="mt-2 border-t border-line pt-2">
              <button type="button" onClick={() => { onClear(); hide(); }} className="h-9 w-full rounded-lg text-sm font-medium text-ink active:bg-surface-alt">Show any time</button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** The month being looked at, for pages that only work by the month. */
export function MonthMenu({ month, onChange }: { month: Date; onChange: (month: Date) => void }) {
  return <PeriodMenu period={periodOf('month', month)} units={['month']} onChange={next => onChange(parseLocalDate(next.date))} />;
}

/** The period menu between arrows that step to the one before or after. The narrowest phones have no room for the arrows beside the page's title. */
export function PeriodSwitcher({ period, onChange }: { period: Period; onChange: (period: Period) => void }) {
  const next = shiftPeriod(period, 1);
  return (
    <PeriodMenu period={period} onChange={onChange}
      before={<span className="max-[359px]:hidden"><IconButton label={`Previous ${period.unit}`} onClick={() => onChange(shiftPeriod(period, -1))}><ChevronLeft size={16} /></IconButton></span>}
      after={<span className="max-[359px]:hidden"><IconButton label={`Next ${period.unit}`} disabled={next.date > todayLocal()} onClick={() => onChange(next)}><ChevronRight size={16} /></IconButton></span>} />
  );
}

/** Under the switcher whenever it isn't on this month, which is where these pages open. */
export function PeriodNote({ period, onChange }: { period: Period; onChange: (period: Period) => void }) {
  const usual = periodOf('month', todayLocal());
  if (period.unit === usual.unit && period.date === usual.date) return null;
  return <FilterNote showing={periodLabel(period)} onClear={() => onChange(usual)} label="Clear filter" />;
}
