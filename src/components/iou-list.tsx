'use client';

import Link from 'next/link';
import { Money } from './ui';
import { dueLabel } from '@/core/bills';
import { outstandingMinor, paidMinor } from '@/core/ious';
import type { IouRow } from '@/core/types';

/** Totals per currency, or a zero in rupees when there is nothing. */
export function Totals({ totals, className }: { totals: Record<string, number>; className: string }) {
  const entries = Object.entries(totals);
  if (!entries.length) return <Money minor={0} className={className} />;
  return <>{entries.map(([currency, minor]) => <Money key={currency} minor={minor} currency={currency} className={`block ${className}`} />)}</>;
}

/** One row of a To receive or To pay back list. It opens the entry to edit it or record a payment. */
export function IouItem({ iou, today, accountName }: { iou: IouRow; today: string; accountName?: string }) {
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
