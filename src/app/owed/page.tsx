'use client';

import { ChevronDown, HandCoins, Plus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Collapse } from '@/components/collapse';
import { useFinance } from '@/components/finance-provider';
import { IouItem, Totals } from '@/components/iou-list';
import { Card, EmptyState, Header, Screen, SectionTitle } from '@/components/ui';
import { isSettled, outstandingByCurrency } from '@/core/ious';
import { todayLocal } from '@/core/local-date';

/** Money owed to you: friends you lent to and clients yet to pay. What you owe others is on the To pay back page. */
export default function Owed() {
  const { ious, accounts } = useFinance();
  const [showSettled, setShowSettled] = useState(false);
  const today = todayLocal();
  const accountName = (id: string | null) => accounts.find(a => a.id === id)?.name;
  const lent = ious.filter(i => i.kind === 'lent');
  const open = lent.filter(i => !isSettled(i));
  const settled = lent.filter(isSettled);

  return (
    <Screen>
      <Header title="To receive" right={
        <Link href="/owed/new" aria-label="Add" className="flex size-9 items-center justify-center rounded-full bg-surface-alt text-ink hover:bg-line"><Plus size={18} /></Link>
      } />

      <section className="mb-2">
        <p className="text-sm text-muted">Still to receive</p>
        <div className="mt-1"><Totals totals={outstandingByCurrency(ious, 'lent')} className="text-figure font-normal leading-none text-ink" /></div>
        <p className="mt-2 text-xs text-muted">Not in any account until you mark it received</p>
      </section>

      <SectionTitle title="Owed to you" />
      <Card className="px-4 py-1">
        {open.length
          ? open.map(i => <IouItem key={i.id} iou={i} today={today} accountName={accountName(i.account_id)} />)
          : <EmptyState icon={HandCoins} title="Nobody owes you" body="Add money you lent, or a client’s payment you are waiting for" action={{ label: 'Add', href: '/owed/new' }} />}
      </Card>

      {settled.length ? (
        <>
          <button type="button" onClick={() => setShowSettled(v => !v)} aria-expanded={showSettled} className="mb-1.5 mt-6 flex w-full items-center justify-between px-1 text-xs font-medium text-subtle">
            <span>Received ({settled.length})</span>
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
