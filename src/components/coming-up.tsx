'use client';

import { ChevronRight, HandCoins, Repeat } from 'lucide-react';
import Link from 'next/link';
import { billStatus, dueLabel, monthlyMinor, nextDueDate } from '@/core/bills';
import { isSettled, outstandingByCurrency } from '@/core/ious';
import { todayLocal } from '@/core/local-date';
import { useFinance } from './finance-provider';
import { Card, Money, SectionTitle } from './ui';

/** Home's shortcut to the two pages that track money not yet moved: what people owe, and what is coming due. */
export function ComingUp() {
  const { ious, bills } = useFinance();
  const lent = ious.filter(i => i.kind === 'lent' && !isSettled(i));
  const owed = outstandingByCurrency(ious, 'lent').LKR ?? 0;
  const owe = outstandingByCurrency(ious, 'borrowed').LKR ?? 0;
  const active = bills.filter(b => billStatus(b) === 'active').sort((a, b) => nextDueDate(a)!.localeCompare(nextDueDate(b)!));
  const next = active[0];
  const nextLabel = next ? dueLabel(nextDueDate(next)!, todayLocal()) : null;
  const monthly = active.filter(b => b.currency === 'LKR').reduce((sum, b) => sum + monthlyMinor(b), 0);

  return (
    <>
      <SectionTitle title="Coming up" />
      <Card className="divide-y divide-line px-4 py-0">
        <Link href="/owed" className="flex items-center gap-3 py-3">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-surface-alt"><HandCoins size={16} className="text-muted" /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-[14px]">To receive</span>
            <span className="block truncate text-[12px] text-muted">
              {lent.length ? `${lent.length} ${lent.length === 1 ? 'person owes' : 'people owe'} you` : 'Nobody owes you'}
              {owe > 0 ? <> · you owe <Money minor={owe} /></> : null}
            </span>
          </span>
          <Money minor={owed} className={`text-[13px] ${owed > 0 ? 'text-income' : 'text-subtle'}`} />
          <ChevronRight size={16} className="text-subtle" />
        </Link>
        <Link href="/recurring" className="flex items-center gap-3 py-3">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-surface-alt"><Repeat size={16} className="text-muted" /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-[14px]">Recurring</span>
            <span className="block truncate text-[12px] text-muted">
              {next && nextLabel ? <>{next.name} · <span className={nextLabel.tone === 'overdue' ? 'text-expense' : nextLabel.tone === 'soon' ? 'text-warning' : ''}>{nextLabel.text}</span></> : 'Subscriptions and instalments'}
            </span>
          </span>
          {active.length ? <span className="text-[12px] text-muted"><Money minor={monthly} className="text-[13px] text-ink" /> /mo</span> : null}
          <ChevronRight size={16} className="text-subtle" />
        </Link>
      </Card>
    </>
  );
}
