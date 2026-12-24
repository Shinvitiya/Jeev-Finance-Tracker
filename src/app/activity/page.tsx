'use client';

import { Search } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useConfirm } from '@/components/confirm-dialog';
import { useFinance } from '@/components/finance-provider';
import { LinkedPage } from '@/components/linked-page';
import { Card, EmptyState, Header, Screen, TransactionItem } from '@/components/ui';
import { useTransactionPages } from '@/components/use-transaction-pages';
import { canQuickConfirm } from '@/core/review';
import { groupByMonthAndDay } from '@/core/transaction-groups';
import type { TransactionFilter } from '@/core/transaction-pages';

type Filter = TransactionFilter;
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' }, { value: 'review', label: 'To review' }, { value: 'expense', label: 'Expenses' },
  { value: 'income', label: 'Income' }, { value: 'refund', label: 'Refunds' }, { value: 'transfer', label: 'Transfers' },
];

/** One-tap review for an imported transaction: confirm it as it is, fix it (needed when no account was matched), or dismiss it. */
function ReviewActions({ id, confirmable }: { id: string; confirmable: boolean }) {
  const { confirmTransaction, deleteTransaction } = useFinance();
  const { confirm, dialog } = useConfirm();
  const button = 'h-8 rounded-lg px-3 text-[13px] font-medium transition-colors';
  return (
    <div className="mb-1 flex items-center gap-2 pb-1 pl-9">
      {dialog}
      {confirmable
        ? <button type="button" onClick={() => confirmTransaction(id)} className={`${button} bg-accent text-accent-ink`}>Confirm</button>
        : <Link href={`/transaction/${id}`} className={`${button} flex items-center bg-accent text-accent-ink`}>Choose account</Link>}
      {confirmable ? <Link href={`/transaction/${id}`} className={`${button} flex items-center bg-surface-alt text-ink`}>Edit</Link> : null}
      <button type="button" onClick={() => confirm({ title: 'Dismiss this transaction?', body: 'It will be deleted.', confirmLabel: 'Dismiss', destructive: true, onConfirm: () => deleteTransaction(id) })}
        className={`${button} ml-auto text-muted hover:text-expense`}>Dismiss</button>
    </div>
  );
}

/** The Home review banner links here with ?review=1. */
export default function ActivityPage() {
  return <LinkedPage param="review" page={Activity} />;
}

function Activity({ linked }: { linked: string | null }) {
  const { categories, accounts } = useFinance();
  const [filter, setFilter] = useState<Filter>(linked ? 'review' : 'all');
  const [search, setSearch] = useState('');
  // Wait for a pause in typing before querying, so each keystroke isn't a database round trip.
  const [debouncedSearch, setDebouncedSearch] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 250);
    return () => clearTimeout(timer);
  }, [search]);
  const { items: visible, loading, loadingMore, hasMore, error, loadMore } = useTransactionPages({ filter, search: debouncedSearch });

  // Load the next page when the end of the list scrolls into view.
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = sentinel.current;
    if (!node || !hasMore) return;
    const observer = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) loadMore(); }, { rootMargin: '400px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, loadMore]);

  const months = groupByMonthAndDay(visible);
  const accountName = (id: string | null) => accounts.find(a => a.id === id)?.name;

  return (
    <Screen>
      <Header title="Activity" />
      <label className="mb-3 flex h-9 items-center gap-2 rounded-xl border border-transparent bg-surface px-3 text-muted focus-within:border-ink/30">
        <Search size={15} />
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Merchant, amount, category or account" aria-label="Search transactions" className="w-full bg-transparent text-[14px] text-ink outline-none placeholder:text-subtle" />
      </label>
      <div className="-mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {FILTERS.map(f => (
          <button key={f.value} type="button" onClick={() => setFilter(f.value)} aria-pressed={filter === f.value}
            className={`h-7 shrink-0 rounded-md border px-2.5 text-[12px] font-medium transition-colors ${filter === f.value ? 'border-[#34343a] bg-surface-alt text-ink' : 'border-line text-muted hover:text-ink'}`}>
            {f.label}
          </button>
        ))}
      </div>
      <div className={`transition-opacity ${loading ? 'opacity-50' : ''}`} aria-busy={loading}>
        {months.length ? months.map(month => (
          <section key={month.key} className="mb-6">
            <h2 className="mb-2 px-1 text-[17px] font-medium text-ink">{month.label}</h2>
            {month.days.map(day => (
              <div key={day.key} className="mb-4">
                <h3 className="mb-1.5 px-1 text-[12px] font-medium text-subtle">{day.label}</h3>
                <Card className="px-2 py-1">
                  {day.items.map(item => (
                    <div key={item.id}>
                      <TransactionItem item={item} category={categories.find(c => c.id === item.category_id)} account={accountName(item.account_id)} transferAccount={accountName(item.transfer_account_id)} />
                      {filter === 'review' && item.review_status === 'needs_review' ? <ReviewActions id={item.id} confirmable={canQuickConfirm(item)} /> : null}
                    </div>
                  ))}
                </Card>
              </div>
            ))}
          </section>
        )) : loading ? null : <Card><EmptyState title="Nothing here" body={search.trim() ? 'No transactions match your search' : 'No transactions in this view yet'} /></Card>}
      </div>
      <div ref={sentinel} aria-hidden />
      {error ? <p role="alert" className="py-4 text-center text-[13px] text-expense">Couldn’t load transactions</p> : null}
      {hasMore ? (
        <button type="button" onClick={loadMore} disabled={loadingMore} className="mx-auto mt-1 flex h-9 items-center rounded-lg px-3 text-[13px] text-muted hover:text-ink disabled:opacity-60">
          {loadingMore ? 'Loading…' : 'Load more'}
        </button>
      ) : null}
    </Screen>
  );
}
