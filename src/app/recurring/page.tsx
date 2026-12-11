'use client';

import { ChevronDown, Plus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Collapse } from '@/components/collapse';
import { useFinance } from '@/components/finance-provider';
import { MerchantLogo } from '@/components/logos';
import { Card, EmptyState, Header, Money, Screen, SectionTitle } from '@/components/ui';
import { monthlySchedule, type ScheduleMonth } from '@/core/bill-schedule';
import { billStatus, dueLabel, formatDay, nextDueDate, remainingMinor, scheduleLabel } from '@/core/bills';
import { monthTitle } from '@/core/calendar';
import { daysBetween, todayLocal } from '@/core/local-date';
import type { BillRow, CategoryRow } from '@/core/types';

/** An amount per currency, such as "LKR 7,000.00 + USD 10.00". */
function Amounts({ byCurrency, className }: { byCurrency: Record<string, number>; className?: string }) {
  const entries = Object.entries(byCurrency);
  return (
    <span className={className}>
      {entries.map(([currency, minor], i) => <span key={currency}>{i ? ' + ' : ''}<Money minor={minor} currency={currency} /></span>)}
    </span>
  );
}

/** One month of the schedule: what falls due in total, then each payment with whether it is still to be paid. */
function MonthCard({ item, categories, today }: { item: ScheduleMonth; categories: CategoryRow[]; today: string }) {
  const left = Object.values(item.leftTotals).some(minor => minor > 0);
  return (
    <Card className="mb-3 px-4 py-3">
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <h3 className="text-[14px] font-medium">{monthTitle(`${item.month}-01`)}</h3>
        <Amounts byCurrency={item.totals} className="text-[14px] font-medium" />
      </div>
      {left ? (
        <p className="mb-1 text-right text-[11px] text-subtle"><Amounts byCurrency={item.leftTotals} /> still to pay</p>
      ) : <p className="mb-1 text-right text-[11px] text-subtle">All paid</p>}
      <ul>
        {item.payments.map(payment => {
          const overdue = !payment.paid && payment.dueDate < today;
          return (
            <li key={`${payment.billId}-${payment.number}`}>
              <Link href={`/recurring/${payment.billId}`} className={`-mx-2 flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-surface-alt ${payment.paid ? 'opacity-45' : ''}`}>
                <MerchantLogo merchant={payment.name} category={categories.find(c => c.id === payment.categoryId)} size={28} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px]">{payment.name}</span>
                  <span className="block truncate text-[12px] text-muted">
                    {formatDay(payment.dueDate, today)}{payment.of != null ? ` · Payment ${payment.number} of ${payment.of}` : ''}
                  </span>
                </span>
                <span className="text-right">
                  <Money minor={payment.amountMinor} currency={payment.currency} className="block text-[13px] font-medium" />
                  <span className={`block text-[11px] ${payment.paid ? 'text-subtle' : overdue ? 'text-expense' : 'text-muted'}`}>
                    {payment.paid ? 'Paid' : overdue ? 'Overdue' : 'To be paid'}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function BillItem({ bill, category, today }: { bill: BillRow; category?: CategoryRow; today: string }) {
  const due = nextDueDate(bill);
  const label = due ? dueLabel(due, today) : null;
  const status = billStatus(bill);
  const left = remainingMinor(bill);
  const detail = bill.total_payments != null
    ? `Payment ${Math.min(bill.paid_count + 1, bill.total_payments)} of ${bill.total_payments}`
    : scheduleLabel(bill);
  return (
    <Link href={`/recurring/${bill.id}`} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-surface-alt active:bg-surface-alt">
      <MerchantLogo merchant={bill.name} category={category} size={32} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-medium text-ink">{bill.name}</span>
        <span className="block truncate text-[12px] text-muted">
          {status === 'active' ? detail : status === 'completed' ? `Paid off · ${bill.total_payments} payments` : 'Ended'}
        </span>
      </span>
      <span className="text-right">
        <Money minor={bill.amount_minor} currency={bill.currency} className="block text-[13px] font-medium" />
        {label ? <span className={`block text-[11px] ${label.tone === 'overdue' ? 'text-expense' : label.tone === 'soon' ? 'text-warning' : 'text-subtle'}`}>{label.text}</span> : null}
        {status === 'active' && left ? <span className="block text-[11px] text-subtle"><Money minor={left} currency={bill.currency} /> left</span> : null}
      </span>
    </Link>
  );
}

export default function Recurring() {
  const { bills, categories } = useFinance();
  const [showFinished, setShowFinished] = useState(false);
  const [showLater, setShowLater] = useState(false);
  const today = todayLocal();
  const byDue = (a: BillRow, b: BillRow) => (nextDueDate(a) ?? '').localeCompare(nextDueDate(b) ?? '');
  const active = bills.filter(b => billStatus(b) === 'active').sort(byDue);
  const subscriptions = active.filter(b => b.total_payments == null);
  const plans = active.filter(b => b.total_payments != null);
  const finished = bills.filter(b => billStatus(b) !== 'active');
  const categoryOf = (bill: BillRow) => categories.find(c => c.id === bill.category_id);
  const schedule = monthlySchedule(bills, today);
  const laterMonths = schedule.filter(m => m.later);

  // What is still unpaid this month, and separately anything unpaid from earlier months (the schedule only reaches back to those while something is overdue).
  const thisMonth = today.slice(0, 7);
  const leftThisMonth = schedule.find(m => m.month === thisMonth)?.leftTotals ?? {};
  const overdue: Record<string, number> = {};
  for (const m of schedule.filter(m => m.month < thisMonth)) for (const [currency, minor] of Object.entries(m.leftTotals)) overdue[currency] = (overdue[currency] ?? 0) + minor;
  const dueThisWeek = active.filter(b => daysBetween(today, nextDueDate(b)!) <= 7).length;
  const planLeft: Record<string, number> = {};
  for (const bill of plans) planLeft[bill.currency] = (planLeft[bill.currency] ?? 0) + (remainingMinor(bill) ?? 0);

  return (
    <Screen>
      <Header title="Recurring" right={
        <Link href="/recurring/new" aria-label="Add recurring payment" className="flex size-8 items-center justify-center rounded-full bg-surface-alt text-ink hover:bg-line"><Plus size={16} /></Link>
      } />

      <section className="mb-2">
        <p className="text-[13px] text-muted">Left to be paid this month</p>
        <div className="mt-1">
          {Object.keys(leftThisMonth).length
            ? Object.entries(leftThisMonth).map(([currency, minor]) => <Money key={currency} minor={minor} currency={currency} className="block text-[28px] font-medium leading-none tracking-tight text-ink" />)
            : <Money minor={0} className="block text-[28px] font-medium leading-none tracking-tight text-ink" />}
        </div>
        <p className="mt-2 text-[12px] text-muted">
          {dueThisWeek ? `${dueThisWeek} due in the next 7 days` : 'Nothing due in the next 7 days'}
          {Object.entries(overdue).filter(([, minor]) => minor > 0).map(([currency, minor]) => <span key={`overdue-${currency}`} className="text-expense"> · <Money minor={minor} currency={currency} /> overdue</span>)}
          {Object.entries(planLeft).filter(([, minor]) => minor > 0).map(([currency, minor]) => <span key={currency}> · <Money minor={minor} currency={currency} /> left on plans</span>)}
        </p>
      </section>

      <SectionTitle title="Subscriptions" />
      <Card className="px-4 py-1">
        {subscriptions.length
          ? subscriptions.map(b => <BillItem key={b.id} bill={b} category={categoryOf(b)} today={today} />)
          : <EmptyState title="No subscriptions" body="Add Spotify, iCloud+, a gym or anything that repeats" />}
      </Card>

      <SectionTitle title="Instalments" />
      <Card className="px-4 py-1">
        {plans.length
          ? plans.map(b => <BillItem key={b.id} bill={b} category={categoryOf(b)} today={today} />)
          : <EmptyState title="No instalment plans" body="Buy now, pay later plans that finish after a few payments" />}
      </Card>

      {schedule.length ? (
        <>
          <SectionTitle title="Month by month" />
          {schedule.filter(m => !m.later).map(item => <MonthCard key={item.month} item={item} categories={categories} today={today} />)}
          {laterMonths.length ? (
            <>
              <button type="button" onClick={() => setShowLater(v => !v)} aria-expanded={showLater} className="mb-3 flex w-full items-center justify-between px-1 text-[12px] font-medium text-subtle">
                <span>Later instalments ({laterMonths.length} month{laterMonths.length === 1 ? '' : 's'})</span>
                <ChevronDown size={14} className={`transition-transform ${showLater ? 'rotate-180' : ''}`} />
              </button>
              <Collapse open={showLater}>
                {laterMonths.map(item => <MonthCard key={item.month} item={item} categories={categories} today={today} />)}
              </Collapse>
            </>
          ) : null}
        </>
      ) : null}

      {finished.length ? (
        <>
          <button type="button" onClick={() => setShowFinished(v => !v)} aria-expanded={showFinished} className="mb-1.5 mt-6 flex w-full items-center justify-between px-1 text-[12px] font-medium text-subtle">
            <span>Finished ({finished.length})</span>
            <ChevronDown size={14} className={`transition-transform ${showFinished ? 'rotate-180' : ''}`} />
          </button>
          <Collapse open={showFinished}>
            <Card className="px-4 py-1">
              {finished.map(b => <BillItem key={b.id} bill={b} category={categoryOf(b)} today={today} />)}
            </Card>
          </Collapse>
        </>
      ) : null}
    </Screen>
  );
}
