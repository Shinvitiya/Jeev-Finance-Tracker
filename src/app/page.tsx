'use client';

import { ChevronRight } from 'lucide-react';
import { categoryColor, CategoryIcon } from '@/components/category-icon';
import { ChartCarousel } from '@/components/chart-carousel';
import { useFinance } from '@/components/finance-provider';
import { dailyBars, SpendingChart } from '@/components/spending-chart';
import { CardThumbnail } from '@/components/logos';
import { TabLink } from '@/components/tab-history';
import { accountSubtitle, Card, EmptyState, Header, Money, MonthSwitcher, Screen, SectionTitle, TransactionItem } from '@/components/ui';
import { formatMoney } from '@/core/money';
import { monthSummary } from '@/core/summary';
import { accountDisplays } from '@/lib/balances';

export default function Home() {
  const { accounts, categories, transactions, ious, month, setMonth } = useFinance();
  const summary = monthSummary(transactions, categories, month);
  const displays = accountDisplays(accounts, transactions, ious);
  const bars = dailyBars(month, summary.dailyFlow);
  const daysSoFar = bars.filter(b => !b.future).length;
  const perDay = daysSoFar ? Math.round(summary.netSpendMinor / daysSoFar) : 0;
  const incomeBars = dailyBars(month, summary.dailyFlow, new Date(), 'incomeMinor');
  const incomePerDay = daysSoFar ? Math.round(summary.incomeMinor / daysSoFar) : 0;
  const topCategories = summary.byCategory.slice(0, 4);
  const cardDebt = displays.reduce((total, d) => total + (d.owedMinor ?? 0), 0);
  const accountName = (id: string | null) => accounts.find(a => a.id === id)?.name;

  return (
    <Screen>
      <Header title="Home" right={<MonthSwitcher month={month} onChange={setMonth} />} />

      <section className="mb-8">
        <ChartCarousel slides={[
          {
            key: 'spent', name: 'spending',
            content: (
              <>
                <p className="text-[13px] text-muted">Spent</p>
                <Money minor={summary.netSpendMinor} className="mt-1 block text-[34px] font-medium leading-none tracking-tight text-ink" />
                <p className="mt-2 text-[12px] text-muted">
                  <span className="font-mono tabular-nums">{formatMoney(perDay)}</span> a day on average
                </p>
                <div className="mt-6"><SpendingChart bars={bars} height={128} /></div>
              </>
            ),
          },
          {
            key: 'received', name: 'income',
            content: (
              <>
                <p className="text-[13px] text-muted">Received</p>
                <Money minor={summary.incomeMinor} className="mt-1 block text-[34px] font-medium leading-none tracking-tight text-ink" />
                <p className="mt-2 text-[12px] text-muted">
                  <span className="font-mono tabular-nums">{formatMoney(incomePerDay)}</span> a day on average
                </p>
                <div className="mt-6"><SpendingChart bars={incomeBars} height={128} emptyLabel="No income" ariaLabel="Income by day" /></div>
              </>
            ),
          },
        ]} />
      </section>

      <div className="mb-2 grid grid-cols-2 gap-3">
        <Card>
          <p className="text-[12px] text-muted">Money in</p>
          <Money minor={summary.incomeMinor} className="mt-1 block text-[15px] font-medium text-income" />
        </Card>
        <Card>
          <p className="text-[12px] text-muted">Money out</p>
          <Money minor={summary.expenseMinor} className="mt-1 block text-[15px] font-medium" />
        </Card>
      </div>

      {summary.reviewCount ? (
        <TabLink href="/activity?review=1" className="mt-3 flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 transition-colors hover:bg-surface-alt">
          <span className="size-1.5 rounded-full bg-accent" aria-hidden />
          <span className="flex-1 text-[14px]">{summary.reviewCount} transaction{summary.reviewCount === 1 ? '' : 's'} to review</span>
          <ChevronRight size={16} className="text-subtle" />
        </TabLink>
      ) : null}

      <SectionTitle title="Where it went" action="Insights" href="/insights" />
      <Card className="space-y-3">
        {topCategories.length ? topCategories.map(item => {
          const category = categories.find(c => c.id === item.categoryId);
          return (
            <div key={item.categoryId ?? 'none'} className="flex items-center gap-3">
              <CategoryIcon category={category} size={24} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-[14px]">{item.categoryName}</span>
                  <Money minor={item.amountMinor} className="text-[13px] text-muted" />
                </div>
                <div className="mt-1.5 h-1 rounded-full bg-surface-alt">
                  <div className="h-1 rounded-full" style={{ width: `${Math.min(100, (item.amountMinor / Math.max(summary.netSpendMinor, 1)) * 100)}%`, backgroundColor: categoryColor(category) }} />
                </div>
              </div>
            </div>
          );
        }) : <EmptyState title="No spending yet" body="Add a transaction to see where your money goes" />}
      </Card>

      <SectionTitle title="Recent" action="All activity" href="/activity" />
      <Card className="px-2 py-1">
        {transactions.length ? transactions.slice(0, 5).map(item => (
          <TransactionItem key={item.id} item={item} category={categories.find(c => c.id === item.category_id)} account={accountName(item.account_id)} transferAccount={accountName(item.transfer_account_id)} />
        )) : <EmptyState title="No activity yet" body="Add a transaction or set up automatic tracking" />}
      </Card>

      <SectionTitle title="Accounts" action="Manage" href="/accounts" />
      <Card className="divide-y divide-line px-4 py-0">
        {displays.map(({ account, amountMinor, label }) => (
          <TabLink key={account.id} href={`/accounts?account=${encodeURIComponent(account.id)}`} className="flex items-center gap-3 py-3">
            <CardThumbnail bankName={account.bank_name} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px]">{account.name}</span>
              <span className="block truncate text-[12px] text-muted">{accountSubtitle(account)}</span>
            </span>
            <span className="text-right">
              <span className="block text-[13px]">{amountMinor == null ? '—' : <Money minor={amountMinor} />}</span>
              <span className="block text-[11px] text-subtle">{label}</span>
            </span>
          </TabLink>
        ))}
        {cardDebt > 0 ? (
          <div className="flex items-center justify-between py-3 text-[13px]">
            <span className="text-muted">Card payments due</span>
            <Money minor={cardDebt} className="text-expense" />
          </div>
        ) : null}
      </Card>
    </Screen>
  );
}
