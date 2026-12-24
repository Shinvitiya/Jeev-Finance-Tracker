'use client';

import { useEffect, useState } from 'react';
import { formatMoney } from '@/core/money';
import type { MonthPlan } from '@/core/safe-to-spend';
import { Money } from './ui';

/** The month last drawn, so the line draws itself again only for a month you haven't just been looking at. */
let drawn: string | null = null;

/**
 * Spending so far as a running total, against a dotted line of what even spending would be. Slide along it to see any day.
 * It ignores the sideways swipe between tabs, which would otherwise fight with sliding.
 */
export function PaceChart({ plan, month }: { plan: MonthPlan; month: Date }) {
  const [picked, setPicked] = useState<number | null>(null);
  const key = `${month.getFullYear()}-${month.getMonth()}`;
  const [draw] = useState(() => drawn !== key);
  useEffect(() => { drawn = key; }, [key]);

  const { cumulative, days, day, budgetMinor } = plan;
  const focus = picked ?? day;
  const spent = Math.max(0, cumulative[focus - 1] ?? 0);
  const under = Math.round((budgetMinor * focus) / days) - spent;
  const top = Math.max(budgetMinor, ...cumulative, 1);
  const x = (d: number) => (d / days) * 100;
  const y = (minor: number) => 100 - (Math.max(0, minor) / top) * 100;
  const line = `M0 100${cumulative.map((minor, i) => `L${x(i + 1).toFixed(2)} ${y(minor).toFixed(2)}`).join('')}`;
  const name = (d: number) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(new Date(month.getFullYear(), month.getMonth(), d));
  const over = under < 0;

  function slide(event: React.PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    setPicked(Math.min(day, Math.max(1, Math.round(((event.clientX - box.left) / box.width) * days))));
  }
  function onKeyDown(event: React.KeyboardEvent) {
    const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
    if (!step) return;
    event.preventDefault();
    setPicked(Math.min(day, Math.max(1, focus + step)));
  }

  return (
    <div>
      <p className="flex items-baseline justify-between gap-3 text-xs text-muted">
        <span className="min-w-0 truncate">
          {picked && picked !== day ? `${name(picked)} · ` : ''}<Money round minor={spent} className="text-ink" /> of <Money round minor={budgetMinor} /> budget
        </span>
        <span className={`shrink-0 ${over ? 'text-expense' : 'text-income'}`}><Money round minor={Math.abs(under)} /> {over ? 'over pace' : 'under pace'}</span>
      </p>
      <div
        role="slider" tabIndex={0} aria-label="Spending by day" aria-valuemin={1} aria-valuemax={day} aria-valuenow={focus}
        aria-valuetext={`${name(focus)}: ${formatMoney(spent)} spent, ${formatMoney(Math.abs(under))} ${over ? 'over' : 'under'} an even pace`}
        data-no-swipe onKeyDown={onKeyDown}
        onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); slide(event); }}
        onPointerMove={event => { if (event.buttons) slide(event); }}
        onPointerUp={() => setPicked(null)} onPointerCancel={() => setPicked(null)} onBlur={() => setPicked(null)}
        className="relative mt-3 h-28 touch-pan-y rounded-lg outline-none focus-visible:ring-1 focus-visible:ring-ink/40"
      >
        <div className={`absolute inset-x-0 inset-y-1.5 ${draw ? 'animate-[draw-in_.9s_cubic-bezier(.3,.7,.2,1)]' : ''}`}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="size-full overflow-visible" aria-hidden>
            <path d={`M0 100L100 ${y(budgetMinor)}`} vectorEffect="non-scaling-stroke" className="fill-none stroke-subtle" strokeWidth={1.5} strokeDasharray="1 5" strokeLinecap="round" />
            <path d={line} vectorEffect="non-scaling-stroke" className="fill-none stroke-ink" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          </svg>
          {picked ? <span className="absolute inset-y-0 w-px bg-line" style={{ left: `${x(focus)}%` }} aria-hidden /> : null}
          <span className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink ring-4 ring-background" style={{ left: `${x(focus)}%`, top: `${y(spent)}%` }} aria-hidden />
        </div>
      </div>
      <div className="relative mt-1.5 h-4 text-xs text-subtle" aria-hidden>
        {plan.today === null || x(day) > 18 ? <span className="absolute left-0">{name(1)}</span> : null}
        {plan.today ? <span className="absolute -translate-x-1/2 text-muted" style={{ left: `clamp(18px, ${x(day)}%, calc(100% - 18px))` }}>Today</span> : null}
        {plan.today === null || x(day) < 84 ? <span className="absolute right-0">{name(days)}</span> : null}
      </div>
    </div>
  );
}
