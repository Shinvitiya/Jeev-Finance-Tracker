'use client';

import { CategoryIcon } from '@/components/category-icon';
import { useFinance } from '@/components/finance-provider';
import { Card, EmptyState, Header, Money, Screen, SectionTitle } from '@/components/ui';
import { budgetProgress } from '@/core/summary';

/** Thin progress bar with a tick showing how far through the month today is. */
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
    return { ...budgetProgress(budget, ids, transactions, today), categoryIds: ids };
  });
  const totalLimit = progress.reduce((t, p) => t + p.budget.limit_minor, 0);
  const totalSpent = progress.reduce((t, p) => t + p.spentMinor, 0);
  const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const dayFraction = today.getDate() / daysInMonth;

  return (
    <Screen>
      <Header title="Budgets" />
      <section className="mb-2">
        <p className="text-[13px] text-muted">Spent of all budgets</p>
        <p className="mt-1 flex items-baseline gap-2">
          <Money minor={totalSpent} className="text-[28px] font-medium leading-none tracking-tight" />
          <span className="text-[13px] text-muted">of <Money minor={totalLimit} /></span>
        </p>
        <PaceBar fraction={totalSpent / Math.max(totalLimit, 1)} dayFraction={dayFraction} tone="bg-accent" />
        <p className="mt-2 text-[12px] text-subtle">Day {today.getDate()} of {daysInMonth}. The tick marks today</p>
      </section>

      <SectionTitle title="This month" />
      {progress.length ? (
        <Card className="divide-y divide-line py-0">
          {progress.map(p => {
            const over = p.remainingMinor < 0;
            const ahead = !over && p.fraction > dayFraction + 0.1;
            return (
              <div key={p.budget.id} className="py-4">
                <div className="flex items-center gap-3">
                  <div className="flex -space-x-1">
                    {p.categoryIds.slice(0, 3).map(id => <span key={id} className="rounded-md ring-2 ring-surface"><CategoryIcon category={categories.find(c => c.id === id)} size={24} /></span>)}
                  </div>
                  <h2 className="min-w-0 flex-1 truncate text-[14px] font-medium">{p.budget.name}</h2>
                  <span className="text-right">
                    <Money minor={Math.abs(p.remainingMinor)} className={`block text-[13px] ${over ? 'text-expense' : 'text-ink'}`} />
                    <span className="block text-[11px] text-subtle">{over ? 'over' : 'left'}</span>
                  </span>
                </div>
                <PaceBar fraction={p.fraction} dayFraction={dayFraction} tone={over ? 'bg-expense' : ahead ? 'bg-warning' : 'bg-[#4a4a52]'} />
                <p className="mt-2 text-[12px] text-muted">
                  <Money minor={p.spentMinor} /> of <Money minor={p.budget.limit_minor} />{ahead ? ' · ahead of pace' : ''}
                </p>
              </div>
            );
          })}
        </Card>
      ) : <Card><EmptyState title="No budgets yet" body="Budgets become editable once data is saved to the server" /></Card>}
    </Screen>
  );
}
