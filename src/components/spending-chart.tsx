'use client';

import { useState } from 'react';
import { formatMoney } from '@/core/money';
import type { YearFlowPoint } from '@/core/types';
import { Money } from './ui';

export interface SpendBar {
  /** Full label shown in the caption when the bar is selected, e.g. "Tue 8 Dec". */
  label: string;
  /** Short axis label; bars without one get no tick. */
  tick?: string;
  valueMinor: number;
  /** The period you are in now (today, this month). Drawn in the accent. */
  current?: boolean;
  /** Periods that have not happened yet. Drawn as faint stubs and not selectable. */
  future?: boolean;
}

/**
 * One series of spending bars. The current period carries the accent and every other bar stays neutral,
 * so spikes and "where am I now" read at a glance. Tapping a bar shows its amount in the caption.
 */
export function SpendingChart({ bars, height = 140, emptyLabel = 'No spending', ariaLabel = 'Spending by period', onSelect }: { bars: SpendBar[]; height?: number; emptyLabel?: string; ariaLabel?: string; /** Takes over what tapping a bar does. The current bar then stays the one in the caption. */ onSelect?: (index: number) => void }) {
  const defaultIndex = Math.max(0, bars.findIndex(b => b.current) >= 0 ? bars.findIndex(b => b.current) : bars.findLastIndex(b => !b.future));
  const [selected, setSelected] = useState<number | null>(null);
  const active = onSelect ? defaultIndex : selected ?? defaultIndex;
  const past = bars.filter(b => !b.future);
  const max = Math.max(1, ...bars.map(b => b.valueMinor));
  const average = past.length ? past.reduce((t, b) => t + b.valueMinor, 0) / past.length : 0;
  const focus = bars[active];
  // The label sits at the right end of the line, unless the last bar is tall enough to cover it there.
  const labelLeft = (bars.at(-1)?.valueMinor ?? 0) > average && (bars[0]?.valueMinor ?? 0) <= average;

  return (
    <div>
      <p className="mb-3 flex items-baseline justify-between text-xs text-muted">
        <span>{focus?.label}</span>
        <span className="text-ink">{focus && focus.valueMinor > 0 ? <Money minor={focus.valueMinor} /> : emptyLabel}</span>
      </p>
      <div className="relative" style={{ height }}>
        {average > 0 ? (
          <div className="pointer-events-none absolute inset-x-0 border-t border-dashed border-line" style={{ bottom: `${(average / max) * 100}%` }}>
            <span className={`absolute -top-4 text-xs text-subtle ${labelLeft ? 'left-0' : 'right-0'}`}>avg</span>
          </div>
        ) : null}
        <div className="flex h-full items-end gap-[3px] border-b border-line" role="group" aria-label={ariaLabel}>
          {bars.map((bar, i) => {
            const isActive = i === active;
            const tone = bar.future ? 'bg-surface-alt/60' : bar.current ? 'bg-accent' : isActive ? 'bg-muted' : 'bg-[#36363a] hover:bg-[#46464b]';
            const barHeight = bar.future ? 3 : bar.valueMinor ? Math.max(3, (bar.valueMinor / max) * height) : 2;
            return (
              <button
                key={i}
                type="button"
                disabled={bar.future}
                onClick={() => (onSelect ?? setSelected)(i)}
                aria-label={`${bar.label}: ${formatMoney(bar.valueMinor)}`}
                aria-pressed={isActive}
                className="flex h-full min-w-0 flex-1 items-end justify-center outline-none focus-visible:ring-1 focus-visible:ring-accent"
              >
                <span className={`block w-full max-w-4 origin-bottom animate-[bar-up_.5s_cubic-bezier(.2,.8,.2,1)_backwards] rounded-t-[3px] transition-colors ${tone}`} style={{ height: barHeight, animationDelay: `${i * 12}ms` }} />
              </button>
            );
          })}
        </div>
      </div>
      <div className="mt-1.5 flex gap-[3px]" aria-hidden>
        {bars.map((bar, i) => (
          <span key={i} className={`min-w-0 flex-1 overflow-visible whitespace-nowrap text-center text-xs ${bar.current ? 'text-ink' : 'text-subtle'}`}>{bar.tick ?? ''}</span>
        ))}
      </div>
    </div>
  );
}

/**
 * Daily bars for one calendar month, with today as the current bar and days after it as future stubs. `kind` picks what each bar
 * measures: spending (the default) or income.
 */
export function dailyBars(
  month: Date,
  dailyFlow: { date: string; expenseMinor: number; incomeMinor: number }[],
  today = new Date(),
  kind: 'expenseMinor' | 'incomeMinor' = 'expenseMinor',
): SpendBar[] {
  const year = month.getFullYear();
  const m = month.getMonth();
  const days = new Date(year, m + 1, 0).getDate();
  const byDate = new Map(dailyFlow.map(d => [d.date, Math.max(0, d[kind])]));
  const fmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  return Array.from({ length: days }, (_, i) => {
    const date = new Date(year, m, i + 1);
    const key = `${year}-${String(m + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`;
    const isToday = date.toDateString() === today.toDateString();
    const day = i + 1;
    return {
      label: isToday ? `Today, ${fmt.format(date)}` : fmt.format(date),
      tick: day === 1 || day % 7 === 1 ? String(day) : undefined,
      valueMinor: byDate.get(key) ?? 0,
      current: isToday,
      future: date > today && !isToday,
    };
  });
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Bars for the twelve months of a year, with this month as the current bar and later ones as future stubs. */
export function monthlyBars(year: number, flow: YearFlowPoint[], today = new Date(), kind: 'expenseMinor' | 'incomeMinor' = 'expenseMinor'): SpendBar[] {
  const now = today.getFullYear() * 12 + today.getMonth();
  return flow.map((point, index) => ({
    label: `${MONTH_NAMES[index]} ${year}`,
    tick: MONTH_NAMES[index].slice(0, 1),
    valueMinor: Math.max(0, point[kind]),
    current: year * 12 + index === now,
    future: year * 12 + index > now,
  }));
}
