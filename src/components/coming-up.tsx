'use client';

import { ArrowUpRight, ChevronRight, HandCoins, Repeat } from 'lucide-react';
import Link from 'next/link';
import { monthlySchedule } from '@/core/bill-schedule';
import { billStatus, dueLabel, nextDueDate } from '@/core/bills';
import { isSettled, outstandingByCurrency } from '@/core/ious';
import { todayLocal } from '@/core/local-date';
import { useFinance } from './finance-provider';
import { Card, Money, SectionTitle } from './ui';

/** Home's shortcut to the two pages that track money not yet moved: what people owe, and what is coming due. */
export function ComingUp() {
  const { ious, bills } = useFinance();
  const lent = ious.filter(i => i.kind === 'lent' && !isSettled(i));
  const owed = outstandingByCurrency(ious, 'lent').LKR ?? 0;
  const borrowed = ious.filter(i => i.kind === 'borrowed' && !isSettled(i));
  const owe = outstandingByCurrency(ious, 'borrowed').LKR ?? 0;
  const active = bills.filter(b => billStatus(b) === 'active').sort((a, b) => nextDueDate(a)!.localeCompare(nextDueDate(b)!));
  const next = active[0];
  const nextLabel = next ? dueLabel(nextDueDate(next)!, todayLocal()) : null;
  // What is still unpaid this month, the same figure as the headline on the Recurring page.
  const today = todayLocal();
  const leftThisMonth = monthlySchedule(bills, today).find(m => m.month === today.slice(0, 7))?.leftTotals.LKR ?? 0;

  return (
    <>
      <SectionTitle title="Coming up" />
      <Card className="divide-y divide-line px-5 py-0">
        <Link href="/owed" className="flex items-center gap-3 py-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-surface-alt"><HandCoins size={16} className="text-muted" /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-[14px]">To receive</span>
            <span className="block truncate text-[12px] text-muted">
              {lent.length ? `${lent.length} ${lent.length === 1 ? 'person owes' : 'people owe'} you` : 'Nobody owes you'}
            </span>
          </span>
          <Money minor={owed} className={`text-[13px] ${owed > 0 ? 'text-income' : 'text-subtle'}`} />
          <ChevronRight size={16} className="text-subtle" />
        </Link>
        <Link href="/to-pay" className="flex items-center gap-3 py-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-surface-alt"><ArrowUpRight size={16} className="text-muted" /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-[14px]">To pay back</span>
            <span className="block truncate text-[12px] text-muted">
              {borrowed.length ? `${borrowed.length} ${borrowed.length === 1 ? 'person' : 'people'} you owe` : 'You owe nobody'}
            </span>
          </span>
          <Money minor={owe} className={`text-[13px] ${owe > 0 ? 'text-expense' : 'text-subtle'}`} />
          <ChevronRight size={16} className="text-subtle" />
        </Link>
        <Link href="/recurring" className="flex items-center gap-3 py-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-surface-alt"><Repeat size={16} className="text-muted" /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-[14px]">Recurring</span>
            <span className="block truncate text-[12px] text-muted">
              {next && nextLabel ? <>{next.name} · <span className={nextLabel.tone === 'overdue' ? 'text-expense' : nextLabel.tone === 'soon' ? 'text-warning' : ''}>{nextLabel.text}</span></> : 'Subscriptions and instalments'}
            </span>
          </span>
          {active.length ? (
            leftThisMonth > 0
              ? <span className="text-[12px] text-muted"><Money minor={leftThisMonth} className="text-[13px] text-ink" /> left</span>
              : <span className="text-[12px] text-subtle">All paid</span>
          ) : null}
          <ChevronRight size={16} className="text-subtle" />
        </Link>
      </Card>
    </>
  );
}
