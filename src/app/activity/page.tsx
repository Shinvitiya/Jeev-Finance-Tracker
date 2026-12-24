'use client';

import { ReceiptText, Search } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useConfirm } from '@/components/confirm-dialog';
import { Chip } from '@/components/form-parts';
import { useFinance } from '@/components/finance-provider';
import { LinkedPage } from '@/components/linked-page';
import { PeriodMenu } from '@/components/period-menu';
import { RowBones } from '@/components/skeleton';
import { SwipeRow } from '@/components/swipe-row';
import { Card, EmptyState, FilterNote, Header, Screen, TransactionItem } from '@/components/ui';
import { useTransactionPages } from '@/components/use-transaction-pages';
import { periodLabel, periodRange, type Period } from '@/core/period';
import { canQuickConfirm } from '@/core/review';
import { unpaidShares } from '@/core/split';
import { groupByMonthAndDay } from '@/core/transaction-groups';
import type { TransactionFilter } from '@/core/transaction-pages';
import type { IouRow, TransactionRow } from '@/core/types';

type Filter = TransactionFilter;
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' }, { value: 'review', label: 'To review' }, { value: 'expense', label: 'Expenses' },
  { value: 'income', label: 'Income' }, { value: 'refund', label: 'Refunds' }, { value: 'transfer', label: 'Transfers' },
];

/** How long a deleted transaction can be brought back. */
const UNDO_MS = 6000;

/** One-tap review for an imported transaction: confirm it as it is, fix it (needed when no account was matched), or dismiss it. */
function ReviewActions({ id, confirmable }: { id: string; confirmable: boolean }) {
  const { confirmTransaction, deleteTransaction } = useFinance();
  const { confirm, dialog } = useConfirm();
  const button = 'h-8 rounded-lg px-3 text-sm font-medium transition-colors';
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
  const { categories, accounts, ious, deleteTransaction, restoreTransaction } = useFinance();
  const [deleted, setDeleted] = useState<{ row: TransactionRow; shares: IouRow[] } | null>(null);
  useEffect(() => {
    if (!deleted) return;
    const timer = setTimeout(() => setDeleted(null), UNDO_MS);
    return () => clearTimeout(timer);
  }, [deleted]);
  const [filter, setFilter] = useState<Filter>(linked ? 'review' : 'all');
  const [period, setPeriod] = useState<Period | null>(null);
  const range = useMemo(() => (period ? periodRange(period) : null), [period]);
  const [search, setSearch] = useState('');
  // Wait for a pause in typing before querying, so each keystroke isn't a database round trip.
  const [debouncedSearch, setDebouncedSearch] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 250);
    return () => clearTimeout(timer);
  }, [search]);
  const { items: visible, loading, loadingMore, hasMore, error, loadMore } = useTransactionPages({ filter, search: debouncedSearch, range });

  // What the list is narrowed down to, in words, or empty when it shows everything.
  const showing = [
    filter === 'all' ? null : FILTERS.find(f => f.value === filter)?.label,
    period ? periodLabel(period) : null,
    search.trim() ? `“${search.trim()}”` : null,
  ].filter(Boolean).join(' · ');
  function clearFilters() {
    setFilter('all');
    setPeriod(null);
    setSearch('');
    setDebouncedSearch('');
  }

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
      <Header profile title="Activity" right={<PeriodMenu period={period} onChange={setPeriod} onClear={() => setPeriod(null)} ahead />} />
      <label className="mb-3 flex h-9 items-center gap-2 rounded-xl border border-transparent bg-surface px-3 text-muted focus-within:border-ink/30">
        <Search size={15} />
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Merchant, amount, category or account" aria-label="Search transactions" className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-subtle" />
      </label>
      <div className="-mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {FILTERS.map(f => <Chip key={f.value} selected={filter === f.value} onClick={() => setFilter(f.value)}>{f.label}</Chip>)}
      </div>
      {showing ? <FilterNote showing={showing} onClear={clearFilters} /> : null}
      <div className={`transition-opacity ${loading ? 'opacity-50 delay-150' : ''}`} aria-busy={loading}>
        {months.length ? months.map(month => (
          <section key={month.key} className="mb-6">
            <h2 className="mb-2 px-1 text-base font-medium text-ink">{month.label}</h2>
            {month.days.map(day => (
              <div key={day.key} data-swipe-group className="mb-4 overflow-hidden">
                <h3 className="mb-1.5 px-1 text-xs font-medium text-subtle">{day.label}</h3>
                <Card className="px-2 py-1">
                  {day.items.map(item => (
                    <SwipeRow key={item.id} label={item.merchant} onDelete={() => { deleteTransaction(item.id); setDeleted({ row: item, shares: unpaidShares(item, ious) }); }}>
                      <TransactionItem item={item} category={categories.find(c => c.id === item.category_id)} account={accountName(item.account_id)} transferAccount={accountName(item.transfer_account_id)} />
                      {filter === 'review' && item.review_status === 'needs_review' ? <ReviewActions id={item.id} confirmable={canQuickConfirm(item)} /> : null}
                    </SwipeRow>
                  ))}
                </Card>
              </div>
            ))}
          </section>
        )) : loading ? <Card className="px-4 py-1"><RowBones rows={6} onCard /></Card> : <Card><EmptyState icon={ReceiptText} title="Nothing here" body={showing ? 'No transactions match these filters' : 'Transactions appear here once you add one'} /></Card>}
      </div>
      <div ref={sentinel} aria-hidden />
      {error ? <p role="alert" className="py-4 text-center text-sm text-expense">Couldn’t load transactions</p> : null}
      {hasMore ? (
        loadingMore
          ? <div role="status" aria-label="Loading more"><Card className="px-4 py-1"><RowBones rows={3} onCard /></Card></div>
          : <button type="button" onClick={loadMore} className="mx-auto mt-1 flex h-9 items-center rounded-lg px-3 text-sm text-muted hover:text-ink">Load more</button>
      ) : null}
      <div role="status" className="pointer-events-none fixed inset-x-0 bottom-[calc(max(0.75rem,env(safe-area-inset-bottom)-0.5rem)+4rem)] z-30 flex justify-center px-4">
        {deleted ? (
          <div key={deleted.row.id} className="pointer-events-auto flex h-11 w-full max-w-sm animate-[fade-up_.25s_cubic-bezier(.2,.8,.2,1)] items-center gap-3 rounded-xl border border-line bg-surface-alt pl-4 pr-1.5 shadow-[0_12px_32px_rgba(0,0,0,.5)]">
            <span className="min-w-0 flex-1 truncate text-sm text-ink">Deleted {deleted.row.merchant}{deleted.shares.length ? ' and what’s owed for it' : ''}</span>
            <button type="button" onClick={() => { restoreTransaction(deleted.row, deleted.shares); setDeleted(null); }} className="h-8 shrink-0 rounded-lg px-3 text-sm font-medium text-accent">Undo</button>
          </div>
        ) : null}
      </div>
    </Screen>
  );
}
