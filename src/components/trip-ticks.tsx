'use client';

import { Check } from 'lucide-react';
import { formatDay } from '@/core/bills';
import { formatLocalDate, todayLocal } from '@/core/local-date';
import type { TransactionRow } from '@/core/types';
import { useFinance } from './finance-provider';
import { MerchantLogo } from './logos';
import { Money } from './ui';

export interface TickRow {
  transaction: TransactionRow;
  on: boolean;
  /** Shown after the date in place of the category. */
  note?: string | null;
}

/** Transactions with a tick each, for choosing which are in a trip. */
export function TripTicks({ rows, onToggle }: { rows: TickRow[]; onToggle: (id: string, on: boolean) => void }) {
  const { categories } = useFinance();
  const today = todayLocal();
  return (
    <ul>
      {rows.map(({ transaction: t, on, note }) => {
        const category = categories.find(c => c.id === t.category_id);
        const detail = note ?? (t.review_status === 'needs_review' ? 'Needs review' : category?.name ?? 'Uncategorized');
        return (
          <li key={t.id}>
            <button type="button" role="checkbox" aria-checked={on} onClick={() => onToggle(t.id, !on)} className="flex w-full items-center gap-3 py-2 text-left">
              <span aria-hidden className={`flex size-5 shrink-0 items-center justify-center rounded-md border ${on ? 'border-transparent bg-ink text-background' : 'border-subtle'}`}>{on ? <Check size={14} strokeWidth={3} /> : null}</span>
              <span className={`flex min-w-0 flex-1 items-center gap-3 ${on ? '' : 'opacity-45'}`}>
                <MerchantLogo merchant={t.merchant} category={category} size={28} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] text-ink">{t.merchant}</span>
                  <span className="block truncate text-[12px] text-muted">{formatDay(formatLocalDate(new Date(t.occurred_at)), today)} · {detail}</span>
                </span>
                <Money minor={t.amount_minor} currency={t.currency} className={`text-[13px] ${t.direction === 'refund' ? 'text-income' : 'text-ink'}`} />
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
