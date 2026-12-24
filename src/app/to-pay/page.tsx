'use client';

import { ArrowUpRight, ChevronDown, Plus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Collapse } from '@/components/collapse';
import { useFinance } from '@/components/finance-provider';
import { IouItem, Totals } from '@/components/iou-list';
import { Card, EmptyState, Header, Screen, SectionTitle } from '@/components/ui';
import { isSettled, outstandingByCurrency } from '@/core/ious';
import { todayLocal } from '@/core/local-date';

/** Money you borrowed and still have to pay back. A reminder only: nothing here changes an account balance. */
export default function ToPay() {
  const { ious, accounts } = useFinance();
  const [showSettled, setShowSettled] = useState(false);
  const today = todayLocal();
  const accountName = (id: string | null) => accounts.find(a => a.id === id)?.name;
  const borrowed = ious.filter(i => i.kind === 'borrowed');
  const open = borrowed.filter(i => !isSettled(i));
  const settled = borrowed.filter(isSettled);

  return (
    <Screen>
      <Header title="To pay back" right={
        <Link href="/to-pay/new" aria-label="Add" className="flex size-9 items-center justify-center rounded-full bg-surface-alt text-ink hover:bg-line"><Plus size={18} /></Link>
      } />

      <section className="mb-2">
        <p className="text-sm text-muted">Still to pay back</p>
        <div className="mt-1"><Totals totals={outstandingByCurrency(ious, 'borrowed')} className="text-figure font-normal leading-none text-ink" /></div>
        <p className="mt-2 text-xs text-muted">A reminder only. It never changes your account balances</p>
      </section>

      <SectionTitle title="You owe" />
      <Card className="px-4 py-1">
        {open.length
          ? open.map(i => <IouItem key={i.id} iou={i} today={today} accountName={accountName(i.account_id)} />)
          : <EmptyState icon={ArrowUpRight} title="You owe nothing" body="Money you borrow from a friend shows up here" action={{ label: 'Add', href: '/to-pay/new' }} />}
      </Card>

      {settled.length ? (
        <>
          <button type="button" onClick={() => setShowSettled(v => !v)} aria-expanded={showSettled} className="mb-1.5 mt-6 flex w-full items-center justify-between px-1 text-xs font-medium text-subtle">
            <span>Paid back ({settled.length})</span>
            <ChevronDown size={14} className={`transition-transform ${showSettled ? 'rotate-180' : ''}`} />
          </button>
          <Collapse open={showSettled}>
            <Card className="px-4 py-1">
              {settled.map(i => <IouItem key={i.id} iou={i} today={today} accountName={accountName(i.account_id)} />)}
            </Card>
          </Collapse>
        </>
      ) : null}
    </Screen>
  );
}
