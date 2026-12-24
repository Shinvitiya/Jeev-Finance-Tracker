'use client';

import { ChartPie } from 'lucide-react';
import Link from 'next/link';
import { categoryColor, CategoryIcon } from '@/components/category-icon';
import { ChartCarousel } from '@/components/chart-carousel';
import { useFinance } from '@/components/finance-provider';
import { MerchantLogo } from '@/components/logos';
import { PeriodNote, PeriodSwitcher } from '@/components/period-menu';
import { dailyBars, monthlyBars, SpendingChart } from '@/components/spending-chart';
import { spendingHref } from '@/components/spending-detail';
import { TripsSection } from '@/components/trips';
import { Card, EmptyState, Header, Money, Screen, SectionTitle, StatPair } from '@/components/ui';
import { parseLocalDate } from '@/core/local-date';
import { comparison, periodOf, periodRange } from '@/core/period';
import { monthForecast, scopeTransactions, topMerchants } from '@/core/spending-detail';
import { monthSummary, periodSummary, spendInRange, yearFlow } from '@/core/summary';

export default function Insights() {
  const { transactions, categories, period, setPeriod } = useFinance();
  const today = new Date();
  const range = periodRange(period);
  const summary = periodSummary(transactions, categories, range);
  const { unit } = period;
  const start = parseLocalDate(period.date);
  const year = start.getFullYear();
  const monthName = new Intl.DateTimeFormat('en-GB', { month: 'long' }).format(start);
  const inProgress = periodOf(unit, today).date === period.date;

  // One day is too short to compare with another, so it says how many payments it had instead.
  const compared = unit === 'day' ? null : comparison({ unit, date: period.date }, today);
  const before = compared ? spendInRange(transactions, compared.range) : 0;
  const change = before ? Math.round(((summary.netSpendMinor - before) / before) * 100) : null;
  const payments = scopeTransactions(transactions, null, range).filter(t => t.direction === 'expense').length;
  const kept = summary.incomeMinor - summary.netSpendMinor;
  const total = Math.max(summary.netSpendMinor, 1);
  const forecast = unit === 'month' && inProgress ? monthForecast(summary.netSpendMinor, today) : null;
  const merchants = topMerchants(transactions, range);

  // A day is shown among the others of its month, and tapping another one moves to it.
  const charted = unit === 'day' ? monthSummary(transactions, categories, start) : summary;
  const flow = yearFlow(transactions, year);
  const bars = (kind: 'expenseMinor' | 'incomeMinor') => {
    if (unit === 'year') return monthlyBars(year, flow, today, kind);
    const days = dailyBars(start, charted.dailyFlow, today, kind);
    return unit === 'day' ? days.map((bar, i) => ({ ...bar, current: i === start.getDate() - 1 })) : days;
  };
  const openDay = unit === 'day' ? (index: number) => setPeriod(periodOf('day', new Date(year, start.getMonth(), index + 1))) : undefined;
  const during = unit === 'day' ? ` · ${monthName}` : '';

  return (
    <Screen>
      <Header profile title="Insights" right={<PeriodSwitcher period={period} onChange={setPeriod} />} />
      <PeriodNote period={period} onChange={setPeriod} />

      <StatPair stats={[
        {
          label: 'Spent', minor: summary.netSpendMinor,
          note: (
            <p className="mt-1 text-xs text-muted">
              {!compared ? (payments === 1 ? '1 payment' : `${payments} payments`)
                : change == null ? `No spending ${compared.label}`
                  : change === 0 ? `Same as ${compared.label}` : `${change > 0 ? '+' : '−'}${Math.abs(change)}% vs ${compared.label}`}
            </p>
          ),
        },
        unit === 'day'
          ? { label: 'Received', minor: summary.incomeMinor, className: summary.incomeMinor ? 'text-income' : undefined }
          : {
            label: kept >= 0 ? 'Kept' : 'Overspent', minor: Math.abs(kept), className: kept >= 0 ? 'text-income' : 'text-expense',
            note: <p className="mt-1 text-xs text-muted">of <Money minor={summary.incomeMinor} /> in</p>,
          },
      ]} />
      {forecast != null ? <p className="mt-3 px-1 text-xs text-muted">At this rate, {monthName} comes to about <Money minor={forecast} className="text-ink" /></p> : null}

      <SectionTitle title={unit === 'year' ? 'By month' : 'By day'} />
      <Card>
        {/* Moving between days of a month keeps the chart in place, so only the chosen bar changes. */}
        <ChartCarousel key={unit === 'day' ? `days-${period.date.slice(0, 7)}` : `${unit}-${period.date}`} slides={[
          {
            key: 'spent', name: 'money out',
            content: (
              <>
                <p className="text-sm text-muted">Money out{during}</p>
                <Money minor={charted.netSpendMinor} className="mb-4 block text-xl" />
                <SpendingChart bars={bars('expenseMinor')} height={96} ariaLabel={unit === 'year' ? 'Spending by month' : 'Spending by day'} onSelect={openDay} />
              </>
            ),
          },
          {
            key: 'received', name: 'money in',
            content: (
              <>
                <p className="text-sm text-muted">Money in{during}</p>
                <Money minor={charted.incomeMinor} className="mb-4 block text-xl text-income" />
                <SpendingChart bars={bars('incomeMinor')} height={96} emptyLabel="No income" ariaLabel={unit === 'year' ? 'Income by month' : 'Income by day'} onSelect={openDay} />
              </>
            ),
          },
        ]} />
      </Card>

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
                <li key={item.categoryId ?? 'none'}><Link href={spendingHref({ categoryId: item.categoryId })} className="-mx-2 flex items-center gap-2.5 rounded-lg px-2 py-2 text-sm transition-colors hover:bg-surface-alt active:bg-surface-alt">
                  <CategoryIcon category={categories.find(c => c.id === item.categoryId)} size={28} />
                  <span className="min-w-0 flex-1 truncate">{item.categoryName}</span>
                  <span className="w-10 text-right tabular-nums text-subtle">{Math.round((item.amountMinor / total) * 100)}%</span>
                  <Money minor={item.amountMinor} className="min-w-28 text-right" />
                </Link></li>
              ))}
            </ul>
          </>
        ) : <EmptyState icon={ChartPie} title={unit === 'day' ? 'No spending on this day' : unit === 'month' ? 'No spending this month' : 'No spending this year'} body="Categories appear once you have expenses" />}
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
                    <span className="block truncate text-sm">{m.merchant}</span>
                    <span className="block text-xs text-muted">{m.count === 1 ? '1 payment' : `${m.count} payments`}</span>
                  </span>
                  <Money minor={m.amountMinor} className="text-sm" />
                </Link></li>
              ))}
            </ul>
          </Card>
        </>
      ) : null}

      <TripsSection />

      {unit !== 'year' ? (
        <>
          <SectionTitle title={`Spending in ${year}`} />
          <Card>
            <SpendingChart key={year} bars={monthlyBars(year, flow, today)} height={112} ariaLabel="Spending by month" />
          </Card>
        </>
      ) : null}
    </Screen>
  );
}
