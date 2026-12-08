'use client';

import { categoryColor } from '@/components/category-icon';
import { useFinance } from '@/components/finance-provider';
import { SpendingChart, type SpendBar } from '@/components/spending-chart';
import { Card, EmptyState, Header, Money, MonthSwitcher, Screen, SectionTitle } from '@/components/ui';
import { monthSummary, spendInFirstDays, yearFlow } from '@/core/summary';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function Insights() {
  const { transactions, categories, month, setMonth } = useFinance();
  const summary = monthSummary(transactions, categories, month);
  const today = new Date();
  // A month in progress is compared with the same days of the previous month, not all of it.
  const inProgress = month.getFullYear() === today.getFullYear() && month.getMonth() === today.getMonth();
  const previousMonth = new Date(month.getFullYear(), month.getMonth() - 1, 1);
  const previousName = MONTH_NAMES[previousMonth.getMonth()];
  const previousDays = new Date(previousMonth.getFullYear(), previousMonth.getMonth() + 1, 0).getDate();
  const compareDays = inProgress ? Math.min(today.getDate(), previousDays) : previousDays;
  const compareLabel = inProgress ? `${previousName} 1–${compareDays}` : previousName;
  const previousSpend = spendInFirstDays(transactions, previousMonth, compareDays);
  const change = previousSpend ? (summary.netSpendMinor - previousSpend) / previousSpend : null;
  const kept = summary.incomeMinor - summary.netSpendMinor;
  const total = Math.max(summary.netSpendMinor, 1);

  const year = month.getFullYear();
  const bars: SpendBar[] = yearFlow(transactions, year).map(p => {
    const index = p.month - 1;
    const thisMonth = year === today.getFullYear() && index === today.getMonth();
    return {
      label: `${MONTH_NAMES[index]} ${year}`,
      tick: MONTH_NAMES[index].slice(0, 1),
      valueMinor: Math.max(0, p.expenseMinor),
      current: thisMonth,
      future: year > today.getFullYear() || (year === today.getFullYear() && index > today.getMonth()),
    };
  });

  return (
    <Screen>
      <Header title="Insights" right={<MonthSwitcher month={month} onChange={setMonth} />} />

      <div className="grid grid-cols-2 gap-3">
        <Card>
          <p className="text-[12px] text-muted">Spent</p>
          <Money minor={summary.netSpendMinor} className="mt-1 block text-[15px] font-medium" />
          <p className="mt-1 text-[12px] text-muted">
            {change == null ? `No spending ${compareLabel}` : Math.round(change * 100) === 0 ? `Same as ${compareLabel}` : `${change > 0 ? '+' : '−'}${Math.abs(Math.round(change * 100))}% vs ${compareLabel}`}
          </p>
        </Card>
        <Card>
          <p className="text-[12px] text-muted">{kept >= 0 ? 'Kept' : 'Overspent'}</p>
          <Money minor={Math.abs(kept)} className={`mt-1 block text-[15px] font-medium ${kept >= 0 ? 'text-income' : 'text-expense'}`} />
          <p className="mt-1 text-[12px] text-muted">Money in minus spent</p>
        </Card>
      </div>

      <SectionTitle title="By category" />
      <Card>
        {summary.byCategory.length ? (
          <>
            <div className="mb-4 flex h-2 gap-0.5 overflow-hidden rounded-full" role="img" aria-label="Share of spending by category">
              {summary.byCategory.map(item => (
                <span key={item.categoryId ?? 'none'} style={{ width: `${(item.amountMinor / total) * 100}%`, backgroundColor: categoryColor(categories.find(c => c.id === item.categoryId)) }} />
              ))}
            </div>
            <ul className="space-y-2.5">
              {summary.byCategory.map(item => (
                <li key={item.categoryId ?? 'none'} className="flex items-center gap-2.5 text-[13px]">
                  <span className="size-2 shrink-0 rounded-[2px]" style={{ backgroundColor: categoryColor(categories.find(c => c.id === item.categoryId)) }} aria-hidden />
                  <span className="min-w-0 flex-1 truncate">{item.categoryName}</span>
                  <span className="w-10 text-right font-mono tabular-nums text-subtle">{Math.round((item.amountMinor / total) * 100)}%</span>
                  <Money minor={item.amountMinor} className="w-28 text-right" />
                </li>
              ))}
            </ul>
          </>
        ) : <EmptyState title="No spending this month" body="Categories appear once you have expenses" />}
      </Card>

      <SectionTitle title={`Spending in ${year}`} />
      <Card>
        <SpendingChart bars={bars} height={112} />
      </Card>
    </Screen>
  );
}
