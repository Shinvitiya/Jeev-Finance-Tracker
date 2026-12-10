'use client';

import { ChevronDown, Plus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Collapse } from '@/components/collapse';
import { useFinance } from '@/components/finance-provider';
import { MerchantLogo } from '@/components/logos';
import { Card, EmptyState, Header, Money, Screen, SectionTitle } from '@/components/ui';
import { billStatus, dueLabel, monthlyMinor, nextDueDate, remainingMinor, scheduleLabel } from '@/core/bills';
import { daysBetween, todayLocal } from '@/core/local-date';
import type { BillRow, CategoryRow } from '@/core/types';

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
  const today = todayLocal();
  const byDue = (a: BillRow, b: BillRow) => (nextDueDate(a) ?? '').localeCompare(nextDueDate(b) ?? '');
  const active = bills.filter(b => billStatus(b) === 'active').sort(byDue);
  const subscriptions = active.filter(b => b.total_payments == null);
  const plans = active.filter(b => b.total_payments != null);
  const finished = bills.filter(b => billStatus(b) !== 'active');
  const categoryOf = (bill: BillRow) => categories.find(c => c.id === bill.category_id);

  const monthly: Record<string, number> = {};
  for (const bill of active) monthly[bill.currency] = (monthly[bill.currency] ?? 0) + monthlyMinor(bill);
  const dueThisWeek = active.filter(b => daysBetween(today, nextDueDate(b)!) <= 7).length;
  const planLeft: Record<string, number> = {};
  for (const bill of plans) planLeft[bill.currency] = (planLeft[bill.currency] ?? 0) + (remainingMinor(bill) ?? 0);

  return (
    <Screen>
      <Header title="Recurring" right={
        <Link href="/recurring/new" aria-label="Add recurring payment" className="flex size-8 items-center justify-center rounded-full bg-surface-alt text-ink hover:bg-line"><Plus size={16} /></Link>
      } />

      <section className="mb-2">
        <p className="text-[13px] text-muted">Costs about, a month</p>
        <div className="mt-1">
          {Object.keys(monthly).length
            ? Object.entries(monthly).map(([currency, minor]) => <Money key={currency} minor={minor} currency={currency} className="block text-[28px] font-medium leading-none tracking-tight text-ink" />)
            : <Money minor={0} className="block text-[28px] font-medium leading-none tracking-tight text-ink" />}
        </div>
        <p className="mt-2 text-[12px] text-muted">
          {dueThisWeek ? `${dueThisWeek} due in the next 7 days` : 'Nothing due in the next 7 days'}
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
