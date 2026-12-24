'use client';

import Link from 'next/link';
import { categoryColor, CategoryIcon } from '@/components/category-icon';
import { useFinance } from '@/components/finance-provider';
import { MerchantLogo } from '@/components/logos';
import { SpendingChart, type SpendBar } from '@/components/spending-chart';
import { spendingHref } from '@/components/spending-detail';
import { TripsSection } from '@/components/trips';
import { Card, EmptyState, Header, Money, MonthSwitcher, Screen, SectionTitle, StatPair } from '@/components/ui';
import { formatMoney } from '@/core/money';
import { monthForecast, topMerchants } from '@/core/spending-detail';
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
  const forecast = inProgress ? monthForecast(summary.netSpendMinor, today) : null;
  const merchants = topMerchants(transactions, month);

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

      <StatPair stats={[
        {
          label: 'Spent', minor: summary.netSpendMinor,
          note: (
            <p className="mt-1 text-[12px] text-muted">
              {change == null ? `No spending ${compareLabel}` : Math.round(change * 100) === 0 ? `Same as ${compareLabel}` : `${change > 0 ? '+' : '−'}${Math.abs(Math.round(change * 100))}% vs ${compareLabel}`}
            </p>
          ),
        },
        {
          label: kept >= 0 ? 'Kept' : 'Overspent', minor: Math.abs(kept), className: kept >= 0 ? 'text-income' : 'text-expense',
          note: <p className="mt-1 text-[12px] text-muted">Money in minus spent</p>,
        },
      ]} />
      {forecast != null ? <p className="mt-3 px-1 text-[12px] text-muted">At this rate, {MONTH_NAMES[month.getMonth()]} comes to about <span className="font-mono tabular-nums text-ink">{formatMoney(forecast)}</span></p> : null}

      <SectionTitle title="By category" />
      <Card>
        {summary.byCategory.length ? (
          <>
            <div className="mb-4 flex h-2 gap-0.5 overflow-hidden rounded-full" role="img" aria-label="Share of spending by category">
              {summary.byCategory.map(item => (
                <span key={item.categoryId ?? 'none'} style={{ width: `${(item.amountMinor / total) * 100}%`, backgroundColor: categoryColor(categories.find(c => c.id === item.categoryId)) }} />
              ))}
            </div>
            <ul>
              {summary.byCategory.map(item => (
                <li key={item.categoryId ?? 'none'}><Link href={spendingHref({ categoryId: item.categoryId })} className="-mx-2 flex items-center gap-2.5 rounded-lg px-2 py-2 text-[13px] transition-colors hover:bg-surface-alt active:bg-surface-alt">
                  <CategoryIcon category={categories.find(c => c.id === item.categoryId)} size={28} />
                  <span className="min-w-0 flex-1 truncate">{item.categoryName}</span>
                  <span className="w-10 text-right font-mono tabular-nums text-subtle">{Math.round((item.amountMinor / total) * 100)}%</span>
                  <Money minor={item.amountMinor} className="min-w-28 text-right" />
                </Link></li>
              ))}
            </ul>
          </>
        ) : <EmptyState title="No spending this month" body="Categories appear once you have expenses" />}
      </Card>

      {merchants.length ? (
        <>
          <SectionTitle title="Top merchants" />
          <Card className="py-3">
            <ul>
              {merchants.map(m => (
                <li key={m.merchant}><Link href={spendingHref({ merchant: m.merchant })} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-surface-alt active:bg-surface-alt">
                  <MerchantLogo merchant={m.merchant} category={categories.find(c => c.id === m.categoryId)} size={28} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px]">{m.merchant}</span>
                    <span className="block text-[12px] text-muted">{m.count === 1 ? '1 payment' : `${m.count} payments`}</span>
                  </span>
                  <Money minor={m.amountMinor} className="text-[13px]" />
                </Link></li>
              ))}
            </ul>
          </Card>
        </>
      ) : null}

      <TripsSection />

      <SectionTitle title={`Spending in ${year}`} />
      <Card>
        <SpendingChart bars={bars} height={112} />
      </Card>
    </Screen>
  );
}
