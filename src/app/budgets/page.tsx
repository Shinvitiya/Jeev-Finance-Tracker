'use client';

import { Plus } from 'lucide-react';
import Link from 'next/link';
import { CategoryIcon } from '@/components/category-icon';
import { ComingUp } from '@/components/coming-up';
import { useFinance } from '@/components/finance-provider';
import { Card, Header, Money, Screen, SectionTitle } from '@/components/ui';
import { budgetProgress, periodPace } from '@/core/summary';
import type { BudgetRecurrence } from '@/core/types';

const EVERY: Record<BudgetRecurrence, string> = { weekly: 'Weekly', monthly: 'Monthly', yearly: 'Yearly' };

/** Thin progress bar with a tick showing how far through the budget's period today is. */
function PaceBar({ fraction, dayFraction, tone }: { fraction: number; dayFraction: number; tone: string }) {
  return (
    <div className="relative mt-3 h-1.5 rounded-full bg-surface-alt">
      <div className={`h-1.5 rounded-full ${tone}`} style={{ width: `${Math.min(100, fraction * 100)}%` }} />
      <div className="absolute -top-1 h-3.5 w-px bg-muted" style={{ left: `${dayFraction * 100}%` }} aria-hidden />
    </div>
  );
}

export default function Budgets() {
  const { budgets, budgetCategories, categories, transactions } = useFinance();
  const today = new Date();
  const progress = budgets.filter(b => b.is_active).map(budget => {
    const ids = budgetCategories.filter(bc => bc.budget_id === budget.id).map(bc => bc.category_id);
    const p = budgetProgress(budget, ids, transactions, today);
    return { ...p, pace: periodPace(p.periodStart, p.periodEnd, today), categoryIds: ids };
  });
  const totalLimit = progress.reduce((t, p) => t + p.budget.limit_minor, 0);
  const totalSpent = progress.reduce((t, p) => t + p.spentMinor, 0);
  // Budgets can run by week, month or year, so the overall tick is what even spending in each would add up to by today.
  const expected = progress.reduce((t, p) => t + p.budget.limit_minor * p.pace.fraction, 0) / Math.max(totalLimit, 1);

  return (
    <Screen>
      <Header title="Budgets" right={
        <Link href="/budgets/new" aria-label="Add budget" className="flex size-8 items-center justify-center rounded-full bg-surface-alt text-ink hover:bg-line"><Plus size={16} /></Link>
      } />
      {progress.length ? <section className="mb-2">
        <p className="text-[13px] text-muted">Spent of all budgets</p>
        <p className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1.5">
          <Money minor={totalSpent} className="text-[32px] font-normal leading-none" />
          <span className="whitespace-nowrap text-[13px] text-muted">of <Money minor={totalLimit} /></span>
        </p>
        <PaceBar fraction={totalSpent / Math.max(totalLimit, 1)} dayFraction={expected} tone="bg-accent" />
        <p className="mt-2 text-[12px] text-subtle">The tick is where even spending would be today</p>
      </section> : null}

      <ComingUp />

      <SectionTitle title="Your budgets" />
      {progress.length ? (
        <Card className="divide-y divide-line py-0">
          {progress.map(p => {
            const over = p.remainingMinor < 0;
            const ahead = !over && p.fraction > p.pace.fraction + 0.1;
            return (
              <Link key={p.budget.id} href={`/budgets/${p.budget.id}`} className="block py-4 transition-colors active:bg-surface-alt">
                <div className="flex items-center gap-3">
                  <div className="flex -space-x-1">
                    {p.categoryIds.slice(0, 3).map(id => <span key={id} className="rounded-lg ring-2 ring-surface"><CategoryIcon category={categories.find(c => c.id === id)} size={28} /></span>)}
                  </div>
                  <h2 className="min-w-0 flex-1 truncate text-[14px] font-medium">{p.budget.name}</h2>
                  <span className="text-right">
                    <Money minor={Math.abs(p.remainingMinor)} className={`block text-[13px] ${over ? 'text-expense' : 'text-ink'}`} />
                    <span className="block text-[11px] text-subtle">{over ? 'over' : 'left'}</span>
                  </span>
                </div>
                <PaceBar fraction={p.fraction} dayFraction={p.pace.fraction} tone={over ? 'bg-expense' : ahead ? 'bg-warning' : 'bg-[#4a4a52]'} />
                <p className="mt-2 text-[12px] text-muted">
                  <Money minor={p.spentMinor} /> of <Money minor={p.budget.limit_minor} />{ahead ? ' · ahead of pace' : ''}
                  <span className="block text-[12px] text-subtle">{EVERY[p.budget.recurrence]} · day {p.pace.day} of {p.pace.days}</span>
                </p>
              </Link>
            );
          })}
        </Card>
      ) : (
        <Card className="py-8 text-center">
          <p className="text-[14px] font-medium">No budgets yet</p>
          <p className="mx-auto mt-1 max-w-[17rem] text-[13px] text-muted">Set a limit for groceries, eating out or all your spending, and Jeev tracks it as you go.</p>
          <Link href="/budgets/new" className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-lg bg-ink px-4 text-[14px] font-medium text-background"><Plus size={16} />Add a budget</Link>
        </Card>
      )}
    </Screen>
  );
}
