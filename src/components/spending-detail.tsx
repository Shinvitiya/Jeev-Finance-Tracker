'use client';

import { ChevronLeft } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { formatMoney } from '@/core/money';
import { scopeByMonth, scopeTransactions, type SpendScope } from '@/core/spending-detail';
import { groupByMonthAndDay } from '@/core/transaction-groups';
import { CategoryIcon } from './category-icon';
import { useFinance } from './finance-provider';
import { MerchantLogo } from './logos';
import { SpendingChart, type SpendBar } from './spending-chart';
import { TabLink } from './tab-history';
import { Card, EmptyState, FitFigure, MonthSwitcher, Screen, SectionTitle, TransactionItem } from './ui';

const NO_CATEGORY = 'none';

/** The link to a category's or merchant's spending page. */
export function spendingHref(scope: SpendScope): string {
  return 'merchant' in scope
    ? `/insights/spending?merchant=${encodeURIComponent(scope.merchant)}`
    : `/insights/spending?category=${encodeURIComponent(scope.categoryId ?? NO_CATEGORY)}`;
}

export function SpendingDetail() {
  const params = useSearchParams();
  const { transactions, categories, accounts, month, setMonth } = useFinance();
  const merchant = params.get('merchant');
  const categoryParam = params.get('category');
  const categoryId = categoryParam && categoryParam !== NO_CATEGORY ? categoryParam : null;
  const scope: SpendScope = merchant ? { merchant } : { categoryId };

  const rows = scopeTransactions(transactions, scope, month);
  const history = scopeByMonth(transactions, scope, month);
  const total = Math.max(0, history[history.length - 1].amountMinor);
  const category = categories.find(c => c.id === (merchant ? rows.find(t => t.category_id)?.category_id : categoryId));
  const title = merchant ?? category?.name ?? 'Misc';

  const today = new Date();
  const name = (m: { year: number; month: number }, style: 'short' | 'long') => new Intl.DateTimeFormat('en-LK', { month: style, year: 'numeric' }).format(new Date(m.year, m.month, 1));
  const bars: SpendBar[] = history.map((m, i) => ({
    label: name(m, 'long'), tick: name(m, 'short').split(' ')[0], valueMinor: Math.max(0, m.amountMinor), current: i === history.length - 1,
  }));
  const expenses = rows.filter(t => t.direction === 'expense').length;
  const accountName = (id: string | null) => accounts.find(a => a.id === id)?.name;

  return (
    <Screen>
      <TabLink href="/insights" className="-ml-1 mb-1 flex w-fit items-center gap-0.5 text-[13px] text-muted"><ChevronLeft size={16} />Insights</TabLink>
      <header className="mb-5 flex min-h-11 items-center gap-3">
        {merchant ? <MerchantLogo merchant={merchant} category={category} size={32} /> : <CategoryIcon category={category} size={32} />}
        <h1 className="min-w-0 flex-1 truncate text-[20px] font-medium text-ink">{title}</h1>
      </header>
      <div className="mb-5 flex justify-center"><MonthSwitcher month={month} onChange={setMonth} /></div>

      <p className="text-[13px] text-muted">Spent</p>
      <FitFigure text={formatMoney(total)} size={32} className="mt-1 leading-none text-ink" />
      <p className="mt-2 text-[12px] text-muted">{expenses === 1 ? '1 payment' : `${expenses} payments`}</p>

      <SectionTitle title="Last 6 months" />
      {/* The key resets the tapped bar when the month changes. */}
      <Card><SpendingChart key={`${month.getFullYear()}-${month.getMonth()}`} bars={bars} height={96} ariaLabel="Spending by month" /></Card>

      <SectionTitle title="Transactions" />
      {rows.length ? groupByMonthAndDay(rows, today).flatMap(group => group.days).map(day => (
        <div key={day.key} className="mb-4">
          <h3 className="mb-1.5 px-1 text-[12px] font-medium text-subtle">{day.label}</h3>
          <Card className="px-2 py-1">
            {day.items.map(item => <TransactionItem key={item.id} item={item} category={categories.find(c => c.id === item.category_id)} account={accountName(item.account_id)} />)}
          </Card>
        </div>
      )) : <Card><EmptyState title="Nothing this month" body="Try another month above" /></Card>}
    </Screen>
  );
}
