'use client';

import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useState } from 'react';
import { formatDay } from '@/core/bills';
import { monthStart, monthTitle, monthWeeks, WEEKDAYS } from '@/core/calendar';
import { addMonths, isLocalDate, parseLocalDate, todayLocal } from '@/core/local-date';
import { Collapse } from './collapse';

/** The days of the month containing `view`, under their weekdays. Days after `latest` can't be picked. */
export function CalendarGrid({ view, value, onPick, latest }: { view: string; value: string; onPick: (date: string) => void; latest?: string }) {
  const today = todayLocal();
  return (
    <>
      <div className="grid grid-cols-7 text-center text-xs text-subtle">
        {WEEKDAYS.map(day => <span key={day} className="py-1.5">{day}</span>)}
      </div>
      <div className="grid grid-cols-7 gap-y-0.5">
        {monthWeeks(view).flat().map(day => {
          const selected = day.date === value;
          const isToday = day.date === today;
          return (
            <button key={day.date} type="button" onClick={() => onPick(day.date)} aria-pressed={selected} disabled={latest !== undefined && day.date > latest}
              aria-label={formatDay(day.date, today)}
              className={`mx-auto flex size-9 items-center justify-center rounded-full text-sm tabular-nums transition-colors disabled:opacity-30 ${
                selected ? 'bg-accent font-medium text-accent-ink'
                  : isToday ? 'border border-accent/70 text-ink hover:bg-surface-alt'
                    : day.inMonth ? 'text-ink hover:bg-surface-alt' : 'text-subtle/60 hover:bg-surface-alt'}`}>
              {Number(day.date.slice(8))}
            </button>
          );
        })}
      </div>
    </>
  );
}

/** A date field that opens a month calendar under it instead of the browser's own picker. Its value is `YYYY-MM-DD`, or empty. */
export function DateField({ id, value, onChange, placeholder = 'Pick a date', clearable = false }: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Lets the date be taken away again, for fields that are optional. */
  clearable?: boolean;
}) {
  const today = todayLocal();
  const valid = isLocalDate(value);
  const [open, setOpen] = useState(false);
  // The month being looked at, which moves independently of the chosen date.
  const [view, setView] = useState(() => monthStart(valid ? value : today));

  function toggle() {
    if (!open) setView(monthStart(valid ? value : today));
    setOpen(!open);
  }

  function pick(date: string) {
    onChange(date);
    setOpen(false);
  }

  const label = valid ? new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(parseLocalDate(value)) : placeholder;

  return (
    <div className="mb-5">
      <div className="flex gap-2">
        <button id={id} type="button" onClick={toggle} aria-expanded={open}
          className={`flex h-[42px] min-w-0 flex-1 items-center gap-2.5 rounded-xl border bg-surface px-3 text-left text-sm outline-none transition-colors ${open ? 'border-ink/30' : 'border-transparent'} ${valid ? 'text-ink' : 'text-subtle'}`}>
          <CalendarDays size={16} className="shrink-0 text-muted" />
          <span className="truncate">{label}</span>
        </button>
        {clearable && valid ? (
          <button type="button" onClick={() => onChange('')} aria-label="Clear date" className="flex size-[42px] shrink-0 items-center justify-center rounded-xl border border-transparent bg-surface text-muted hover:text-ink"><X size={18} /></button>
        ) : null}
      </div>

      <Collapse open={open}>
        <div className="overflow-hidden">
          <div className="mt-2 rounded-xl border border-line bg-surface p-3">
            <div className="mb-2 flex items-center justify-between">
              <button type="button" aria-label="Previous month" onClick={() => setView(addMonths(view, -1))} className="flex size-9 items-center justify-center rounded-full bg-surface-alt text-ink hover:bg-line"><ChevronLeft size={16} /></button>
              <span className="text-sm font-medium text-ink" aria-live="polite">{monthTitle(view)}</span>
              <button type="button" aria-label="Next month" onClick={() => setView(addMonths(view, 1))} className="flex size-9 items-center justify-center rounded-full bg-surface-alt text-ink hover:bg-line"><ChevronRight size={16} /></button>
            </div>
            <CalendarGrid view={view} value={value} onPick={pick} />
            <div className="mt-2 flex items-center justify-between border-t border-line pt-2">
              <button type="button" onClick={() => pick(today)} className="h-8 rounded-lg px-2 text-sm font-medium text-accent">Today</button>
              <button type="button" onClick={() => setOpen(false)} className="h-8 rounded-lg px-2 text-sm font-medium text-muted hover:text-ink">Close</button>
            </div>
          </div>
        </div>
      </Collapse>
    </div>
  );
}
