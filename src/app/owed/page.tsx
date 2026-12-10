'use client';

import { ChevronDown, Plus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Collapse } from '@/components/collapse';
import { useFinance } from '@/components/finance-provider';
import { Card, EmptyState, Header, Money, Screen, SectionTitle } from '@/components/ui';
import { dueLabel } from '@/core/bills';
import { isSettled, outstandingByCurrency, outstandingMinor, paidMinor } from '@/core/ious';
import { todayLocal } from '@/core/local-date';
import type { IouRow } from '@/core/types';

/** Totals per currency, or a zero in rupees when there is nothing. */
function Totals({ totals, className }: { totals: Record<string, number>; className: string }) {
  const entries = Object.entries(totals);
  if (!entries.length) return <Money minor={0} className={className} />;
  return <>{entries.map(([currency, minor]) => <Money key={currency} minor={minor} currency={currency} className={`block ${className}`} />)}</>;
}

function IouItem({ iou, today, accountName }: { iou: IouRow; today: string; accountName?: string }) {
  const left = outstandingMinor(iou);
  const settled = left === 0;
  const due = !settled && iou.due_date ? dueLabel(iou.due_date, today) : null;
  const lent = iou.kind === 'lent';
  const detail = [accountName ? `${lent ? 'Lent from' : 'Received into'} ${accountName}` : null, iou.note].filter(Boolean).join(' · ');
  return (
    <Link href={`/owed/${iou.id}`} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-surface-alt active:bg-surface-alt">
      <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-alt text-[13px] font-medium text-muted">{iou.person.trim().charAt(0).toUpperCase()}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-medium text-ink">{iou.person}</span>
        <span className="block truncate text-[12px] text-muted">
          {due ? <span className={due.tone === 'overdue' ? 'text-expense' : due.tone === 'soon' ? 'text-warning' : ''}>{due.text}{detail ? ' · ' : ''}</span> : null}
          {detail || (!due ? (settled ? 'Settled' : lent ? 'Not paid yet' : 'Not paid back yet') : '')}
        </span>
      </span>
      <span className="text-right">
        <Money minor={settled ? iou.amount_minor : left} currency={iou.currency} className={`block text-[13px] font-medium ${settled ? 'text-subtle' : lent ? 'text-income' : 'text-ink'}`} />
        {!settled && paidMinor(iou) > 0 ? <span className="block text-[11px] text-subtle">of <Money minor={iou.amount_minor} currency={iou.currency} /></span> : null}
      </span>
    </Link>
  );
}

export default function Owed() {
  const { ious, accounts } = useFinance();
  const [showSettled, setShowSettled] = useState(false);
  const today = todayLocal();
  const accountName = (id: string | null) => accounts.find(a => a.id === id)?.name;
  const open = (kind: IouRow['kind']) => ious.filter(i => i.kind === kind && !isSettled(i));
  const toReceive = open('lent');
  const toPay = open('borrowed');
  const settled = ious.filter(isSettled);
  const owe = outstandingByCurrency(ious, 'borrowed');

  return (
    <Screen>
      <Header title="Owed" right={
        <Link href="/owed/new" aria-label="Add" className="flex size-8 items-center justify-center rounded-full bg-surface-alt text-ink hover:bg-line"><Plus size={16} /></Link>
      } />

      <section className="mb-2">
        <p className="text-[13px] text-muted">To receive</p>
        <div className="mt-1"><Totals totals={outstandingByCurrency(ious, 'lent')} className="text-[28px] font-medium leading-none tracking-tight text-ink" /></div>
        <p className="mt-2 text-[12px] text-muted">
          {Object.keys(owe).length ? <>You owe <Totals totals={owe} className="inline" /> · </> : null}
          Not counted as income until you mark it received
        </p>
      </section>

      <SectionTitle title="To receive" />
      <Card className="px-4 py-1">
        {toReceive.length
          ? toReceive.map(i => <IouItem key={i.id} iou={i} today={today} accountName={accountName(i.account_id)} />)
          : <EmptyState title="Nobody owes you" body="Add money you lent, or a client’s payment you are waiting for" />}
      </Card>

      <SectionTitle title="To pay back" />
      <Card className="px-4 py-1">
        {toPay.length
          ? toPay.map(i => <IouItem key={i.id} iou={i} today={today} accountName={accountName(i.account_id)} />)
          : <EmptyState title="You owe nothing" body="Money you borrow from a friend shows up here" />}
      </Card>

      {settled.length ? (
        <>
          <button type="button" onClick={() => setShowSettled(v => !v)} aria-expanded={showSettled} className="mb-1.5 mt-6 flex w-full items-center justify-between px-1 text-[12px] font-medium text-subtle">
            <span>Settled ({settled.length})</span>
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
