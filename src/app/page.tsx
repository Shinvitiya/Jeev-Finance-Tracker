'use client';

import { ChevronRight, Plus, ReceiptText } from 'lucide-react';
import Link from 'next/link';
import { CardStack } from '@/components/bank-card';
import { Figure } from '@/components/figure';
import { useFinance } from '@/components/finance-provider';
import { MerchantLogo } from '@/components/logos';
import { MonthMenu } from '@/components/period-menu';
import { PaceChart } from '@/components/pace-chart';
import { ProfileButton } from '@/components/profile';
import { dailyBars, SpendingChart } from '@/components/spending-chart';
import { TabLink } from '@/components/tab-history';
import { EmptyState, Money, Screen, SectionTitle, TransactionItem } from '@/components/ui';
import { monthlySchedule } from '@/core/bill-schedule';
import { dueLabel } from '@/core/bills';
import { todayLocal } from '@/core/local-date';
import { monthPlan, type MonthPlan } from '@/core/safe-to-spend';
import { monthSummary } from '@/core/summary';
import { accountDisplays } from '@/lib/balances';

/** Cards shown in Home's wallet before the rest are left to the Wallet page. */
const MAX_CARDS = 4;

/** What the headline means, in one sentence. */
function SafeNote({ today }: { today: NonNullable<MonthPlan['today']> }) {
  const { safeMinor, leftMinor, daysLeft, billsMinor } = today;
  const bills = billsMinor > 0 ? <>, after <Money round minor={billsMinor} /> set aside for bills</> : null;
  if (leftMinor < 0) return <><Money round minor={-leftMinor} className="text-expense" /> over budget this month{billsMinor > 0 ? <>, counting <Money round minor={billsMinor} /> of bills still due</> : null}</>;
  if (leftMinor === 0) return <>Your budgets are used up for this month{bills}</>;
  if (daysLeft === 1) return <>On the last day of the month{bills}</>;
  if (safeMinor === 0) return <>Today&rsquo;s share is spent. <Money round minor={leftMinor} /> is left for the {daysLeft - 1 === 1 ? 'day' : `${daysLeft - 1} days`} after{bills}</>;
  return <><Money round minor={leftMinor} /> for the next {daysLeft} days{bills}</>;
}

export default function Home() {
  const { accounts, categories, transactions, budgets, budgetCategories, bills, month, setMonth } = useFinance();
  const now = new Date();
  const current = month.getFullYear() === now.getFullYear() && month.getMonth() === now.getMonth();
  const summary = monthSummary(transactions, categories, month);
  const plan = monthPlan({ budgets, budgetCategories, transactions, bills }, month, now);
  const bars = dailyBars(month, summary.dailyFlow);
  const daysSoFar = bars.filter(b => !b.future).length;
  const perDay = daysSoFar ? Math.round(summary.netSpendMinor / daysSoFar) : 0;
  const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'short' }).format(now);
  const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' }).format(now);
  const monthName = new Intl.DateTimeFormat('en-GB', { month: 'long' }).format(month);

  const today = todayLocal(now);
  const schedule = monthlySchedule(bills, today, { ongoing: 2, plans: 2 });
  const upcoming = schedule.flatMap(m => m.payments).filter(p => !p.paid).slice(0, 2);
  const dueThisMonth = schedule.filter(m => m.month <= today.slice(0, 7)).reduce((sum, m) => sum + (m.leftTotals.LKR ?? 0), 0);

  const displays = accountDisplays(accounts, transactions);
  const cardDebt = displays.reduce((total, d) => total + (d.owedMinor ?? 0), 0);
  const accountName = (id: string | null) => accounts.find(a => a.id === id)?.name;
  const category = (id: string | null) => categories.find(c => c.id === id);

  return (
    <Screen>
      <header className="mb-6 flex h-11 items-center justify-between gap-3">
        <ProfileButton />
        <h1 className="min-w-0 flex-1 truncate text-sm text-muted">{weekday} {date}</h1>
        <MonthMenu month={month} onChange={setMonth} />
      </header>

      <section>
        <h2 className="text-base">{plan?.today ? 'Safe to spend today' : current ? 'Spent this month' : `Spent in ${monthName}`}</h2>
        <Figure countFrom="home" minor={plan?.today ? plan.today.safeMinor : summary.netSpendMinor} cents={!plan?.today} size={64} className="mt-2 font-medium leading-none text-ink" />
        <p className="mt-3 text-pretty text-sm text-muted">
          {plan?.today ? <SafeNote today={plan.today} /> : <><Money minor={perDay} /> a day on average</>}
        </p>
        <div className="mt-8">
          {plan ? <PaceChart key={`${month.getFullYear()}-${month.getMonth()}`} plan={plan} month={month} /> : <SpendingChart key={`${month.getFullYear()}-${month.getMonth()}`} bars={bars} height={112} />}
        </div>
        {!plan && current ? (
          <Link href="/budgets/new" className="mt-5 flex h-11 items-center justify-center gap-1.5 rounded-xl bg-surface text-sm font-medium text-ink transition-transform active:scale-[.98]">
            <Plus size={16} />Set a budget to see what&rsquo;s safe to spend
          </Link>
        ) : null}
      </section>

      {summary.reviewCount ? (
        <TabLink href="/activity?review=1" className="mt-8 flex h-12 items-center gap-3 rounded-xl bg-surface px-4 transition-colors hover:bg-surface-alt active:bg-surface-alt">
          <span className="size-1.5 rounded-full bg-warning" aria-hidden />
          <span className="flex-1 text-sm">{summary.reviewCount} transaction{summary.reviewCount === 1 ? '' : 's'} to review</span>
          <ChevronRight size={16} className="text-subtle" />
        </TabLink>
      ) : null}

      {upcoming.length ? (
        <>
          <SectionTitle title="Next up" action={dueThisMonth > 0 ? <span><Money round minor={dueThisMonth} /> due this month</span> : 'All bills'} href="/recurring" />
          <div className="grid grid-cols-2 gap-3">
            {upcoming.map(payment => {
              const due = dueLabel(payment.dueDate, today);
              return (
                <Link key={`${payment.billId}-${payment.number}`} href={`/recurring/${payment.billId}`} className="min-w-0 rounded-2xl bg-surface p-4 transition-colors hover:bg-surface-alt active:bg-surface-alt">
                  <span className="flex items-center justify-between gap-2">
                    <MerchantLogo merchant={payment.name} category={category(payment.categoryId)} size={32} />
                    <span className={`text-right text-xs ${due.tone === 'overdue' ? 'text-expense' : due.tone === 'soon' ? 'text-warning' : 'text-muted'}`}>{due.text}</span>
                  </span>
                  <span className="mt-4 block truncate text-sm text-muted">{payment.name}</span>
                  <Money minor={payment.amountMinor} currency={payment.currency} className="block text-base font-medium" />
                </Link>
              );
            })}
          </div>
        </>
      ) : null}

      <SectionTitle title="Wallet" action={accounts.length ? `${accounts.length} account${accounts.length === 1 ? '' : 's'}` : undefined} href="/accounts" />
      {displays.length ? <CardStack displays={displays.slice(0, MAX_CARDS)} /> : (
        <Link href="/accounts/new" className="flex h-24 items-center justify-center gap-1.5 rounded-2xl border border-dashed border-line text-sm font-medium text-muted active:bg-surface"><Plus size={16} />Add your first account</Link>
      )}
      {cardDebt > 0 ? (
        <p className="mt-3 flex items-center justify-between text-sm text-muted">Card payments due<Money minor={cardDebt} className="text-expense" /></p>
      ) : null}

      <SectionTitle title="Recent" action="All activity" href="/activity" />
      {transactions.length ? transactions.slice(0, 3).map(item => (
        <TransactionItem key={item.id} item={item} category={category(item.category_id)} account={accountName(item.account_id)} transferAccount={accountName(item.transfer_account_id)} />
      )) : <EmptyState icon={ReceiptText} title="No activity yet" body="Add your first transaction, or let your bank’s messages do it with automatic tracking" action={{ label: 'Add a transaction', href: '/transaction/new' }} />}
    </Screen>
  );
}
