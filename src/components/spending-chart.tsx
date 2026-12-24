'use client';

import { useState } from 'react';
import { formatMoney } from '@/core/money';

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
export function SpendingChart({ bars, height = 140, emptyLabel = 'No spending', ariaLabel = 'Spending by period' }: { bars: SpendBar[]; height?: number; emptyLabel?: string; ariaLabel?: string }) {
  const defaultIndex = Math.max(0, bars.findIndex(b => b.current) >= 0 ? bars.findIndex(b => b.current) : bars.findLastIndex(b => !b.future));
  const [selected, setSelected] = useState<number | null>(null);
  const active = selected ?? defaultIndex;
  const past = bars.filter(b => !b.future);
  const max = Math.max(1, ...bars.map(b => b.valueMinor));
  const average = past.length ? past.reduce((t, b) => t + b.valueMinor, 0) / past.length : 0;
  const focus = bars[active];
  // The label sits at the right end of the line, unless the last bar is tall enough to cover it there.
  const labelLeft = (bars.at(-1)?.valueMinor ?? 0) > average && (bars[0]?.valueMinor ?? 0) <= average;

  return (
    <div>
      <p className="mb-3 flex items-baseline justify-between text-[12px] text-muted">
        <span>{focus?.label}</span>
        <span className="font-mono tabular-nums text-ink">{focus && focus.valueMinor > 0 ? formatMoney(focus.valueMinor) : emptyLabel}</span>
      </p>
      <div className="relative" style={{ height }}>
        {average > 0 ? (
          <div className="pointer-events-none absolute inset-x-0 border-t border-dashed border-line" style={{ bottom: `${(average / max) * 100}%` }}>
            <span className={`absolute -top-4 font-mono text-[10px] text-subtle ${labelLeft ? 'left-0' : 'right-0'}`}>avg</span>
          </div>
        ) : null}
        <div className="flex h-full items-end gap-[3px] border-b border-line" role="group" aria-label={ariaLabel}>
          {bars.map((bar, i) => {
            const isActive = i === active;
            const tone = bar.future ? 'bg-surface-alt/60' : bar.current ? 'bg-accent' : isActive ? 'bg-muted' : 'bg-[#2a2a2a] hover:bg-[#3a3a3a]';
            const barHeight = bar.future ? 3 : bar.valueMinor ? Math.max(3, (bar.valueMinor / max) * height) : 2;
            return (
              <button
                key={i}
                type="button"
                disabled={bar.future}
                onClick={() => setSelected(i)}
                aria-label={`${bar.label}: ${formatMoney(bar.valueMinor)}`}
                aria-pressed={isActive}
                className="flex h-full min-w-0 flex-1 items-end justify-center outline-none focus-visible:ring-1 focus-visible:ring-accent"
              >
                <span className={`block w-full max-w-4 rounded-t-[3px] transition-colors ${tone}`} style={{ height: barHeight }} />
              </button>
            );
          })}
        </div>
      </div>
      <div className="mt-1.5 flex gap-[3px]" aria-hidden>
        {bars.map((bar, i) => (
          <span key={i} className={`min-w-0 flex-1 overflow-visible whitespace-nowrap text-center font-mono text-[10px] ${bar.current ? 'text-ink' : 'text-subtle'}`}>{bar.tick ?? ''}</span>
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
  const fmt = new Intl.DateTimeFormat('en-LK', { weekday: 'short', day: 'numeric', month: 'short' });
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
