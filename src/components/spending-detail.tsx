'use client';

import { ChevronLeft } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { parseLocalDate } from '@/core/local-date';
import { periodRange } from '@/core/period';
import { scopeByMonth, scopeTransactions, spendMinor, type SpendScope } from '@/core/spending-detail';
import { groupByMonthAndDay } from '@/core/transaction-groups';
import { CategoryIcon } from './category-icon';
import { useFinance } from './finance-provider';
import { MerchantLogo } from './logos';
import { PeriodNote, PeriodSwitcher } from './period-menu';
import { monthlyBars, SpendingChart, type SpendBar } from './spending-chart';
import { TabLink } from './tab-history';
import { Card, EmptyState, Screen, SectionTitle, TransactionItem } from './ui';
import { Figure } from './figure';

const NO_CATEGORY = 'none';

/** The link to a category's or merchant's spending page. */
export function spendingHref(scope: SpendScope): string {
  return 'merchant' in scope
    ? `/insights/spending?merchant=${encodeURIComponent(scope.merchant)}`
    : `/insights/spending?category=${encodeURIComponent(scope.categoryId ?? NO_CATEGORY)}`;
}

export function SpendingDetail() {
  const params = useSearchParams();
  const { transactions, categories, accounts, period, setPeriod } = useFinance();
  const merchant = params.get('merchant');
  const categoryParam = params.get('category');
  const categoryId = categoryParam && categoryParam !== NO_CATEGORY ? categoryParam : null;
  const scope: SpendScope = merchant ? { merchant } : { categoryId };

  const rows = scopeTransactions(transactions, scope, periodRange(period));
  const total = Math.max(0, rows.reduce((sum, t) => sum + (spendMinor(t, t.currency) ?? 0), 0));
  // A year shows its own twelve months; a day or month shows the six up to it.
  const start = parseLocalDate(period.date);
  const wholeYear = period.unit === 'year';
  const history = wholeYear ? scopeByMonth(transactions, scope, new Date(start.getFullYear(), 11, 1), 12) : scopeByMonth(transactions, scope, start);
  const category = categories.find(c => c.id === (merchant ? rows.find(t => t.category_id)?.category_id : categoryId));
  const title = merchant ?? category?.name ?? 'Misc';

  const today = new Date();
  const name = (m: { year: number; month: number }, style: 'short' | 'long') => new Intl.DateTimeFormat('en-GB', { month: style, year: 'numeric' }).format(new Date(m.year, m.month, 1));
  const bars: SpendBar[] = wholeYear
    ? monthlyBars(start.getFullYear(), history.map(m => ({ month: m.month + 1, incomeMinor: 0, expenseMinor: m.amountMinor })), today)
    : history.map((m, i) => ({
      label: name(m, 'long'), tick: name(m, 'short').split(' ')[0], valueMinor: Math.max(0, m.amountMinor), current: i === history.length - 1,
    }));
  const expenses = rows.filter(t => t.direction === 'expense').length;
  const accountName = (id: string | null) => accounts.find(a => a.id === id)?.name;

  return (
    <Screen>
      <div className="mb-3 flex h-11 items-center justify-between gap-2">
        <TabLink href="/insights" className="-ml-1 flex items-center gap-0.5 text-sm text-muted"><ChevronLeft size={16} />Insights</TabLink>
        <PeriodSwitcher period={period} onChange={setPeriod} />
      </div>
      <PeriodNote period={period} onChange={setPeriod} />
      <header className="mb-4 flex min-h-11 items-center gap-3">
        {merchant ? <MerchantLogo merchant={merchant} category={category} size={32} /> : <CategoryIcon category={category} size={32} />}
        <h1 className="min-w-0 flex-1 truncate text-xl font-medium text-ink">{title}</h1>
      </header>
      <p className="text-sm text-muted">Spent</p>
      <Figure minor={total} size={32} className="mt-1 leading-none text-ink" />
      <p className="mt-2 text-xs text-muted">{expenses === 1 ? '1 payment' : `${expenses} payments`}</p>

      <SectionTitle title={wholeYear ? 'By month' : 'Last 6 months'} />
      {/* The key resets the tapped bar when the period changes. */}
      <Card><SpendingChart key={`${period.unit}-${period.date}`} bars={bars} height={96} ariaLabel="Spending by month" /></Card>

      <SectionTitle title="Transactions" />
      {rows.length ? groupByMonthAndDay(rows, today).flatMap(group => group.days).map(day => (
        <div key={day.key} className="mb-4">
          <h3 className="mb-1.5 px-1 text-xs font-medium text-subtle">{day.label}</h3>
          <Card className="px-2 py-1">
            {day.items.map(item => <TransactionItem key={item.id} item={item} category={categories.find(c => c.id === item.category_id)} account={accountName(item.account_id)} />)}
          </Card>
        </div>
      )) : <Card><EmptyState title="Nothing here" body="Try another time above" /></Card>}
    </Screen>
  );
}
