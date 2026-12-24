'use client';

import { ChevronLeft, ChevronRight, MapPin, Pencil, Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { parseLocalDate } from '@/core/local-date';
import { formatMoney } from '@/core/money';
import { groupByMonthAndDay } from '@/core/transaction-groups';
import { listTrips, tripTransactions, type TripSummary } from '@/core/trips';
import { categoryColor, CategoryIcon } from './category-icon';
import { useFinance } from './finance-provider';
import { TabLink } from './tab-history';
import { TripEdit } from './trip-edit';
import { Card, EmptyState, FitFigure, Money, Screen, SectionTitle, TransactionItem } from './ui';

const SHOWN = 3;

export const tripHref = (name: string) => `/insights/trip?name=${encodeURIComponent(name)}`;
export const tripAddHref = (name?: string) => (name ? `/insights/trip/add?name=${encodeURIComponent(name)}` : '/insights/trip/add');

/** "10 Dec – 12 Dec 2026", or one date for a single day. */
function tripDates({ start, end }: TripSummary): string {
  const show = (date: string, year: boolean) => new Intl.DateTimeFormat('en-LK', { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}) }).format(parseLocalDate(date));
  return start === end ? show(end, true) : `${show(start, start.slice(0, 4) !== end.slice(0, 4))} – ${show(end, true)}`;
}

/** Trips and events on Insights, latest first, whatever month is being looked at. */
export function TripsSection() {
  const { transactions } = useFinance();
  const [all, setAll] = useState(false);
  const trips = listTrips(transactions);
  return (
    <>
      <SectionTitle title="Trips and events" />
      <Card className="py-3">
        <ul>
          {(all ? trips : trips.slice(0, SHOWN)).map(trip => (
            <li key={trip.name}><Link href={tripHref(trip.name)} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-surface-alt active:bg-surface-alt">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-surface-alt"><MapPin size={15} className="text-muted" /></span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px]">{trip.name}</span>
                <span className="block truncate text-[12px] text-muted">{tripDates(trip)}</span>
              </span>
              <Money minor={Math.max(0, trip.totalMinor)} className="text-[13px]" />
            </Link></li>
          ))}
          {trips.length > SHOWN ? <li><button type="button" onClick={() => setAll(!all)} aria-expanded={all} className="h-9 text-[13px] text-muted hover:text-ink">{all ? 'Show fewer' : `Show all ${trips.length}`}</button></li> : null}
          <li><Link href={tripAddHref()} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-surface-alt active:bg-surface-alt">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-surface-alt"><Plus size={15} className="text-muted" /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14px]">New trip or event</span>
              {trips.length ? null : <span className="block text-[12px] text-muted">See what a holiday or a wedding cost in total</span>}
            </span>
            <ChevronRight size={16} className="text-subtle" />
          </Link></li>
        </ul>
      </Card>
    </>
  );
}

export function TripDetail() {
  const router = useRouter();
  const name = useSearchParams().get('name') ?? '';
  const { transactions, categories, accounts } = useFinance();
  const [editing, setEditing] = useState(false);

  const rows = tripTransactions(transactions, name);
  const trip = listTrips(rows)[0];
  const back = <TabLink href="/insights" className="-ml-1 mb-1 flex w-fit items-center gap-0.5 text-[13px] text-muted"><ChevronLeft size={16} />Insights</TabLink>;
  if (!trip) return <Screen>{back}<EmptyState title="Trip not found" body="It has no transactions any more, or was renamed" /></Screen>;

  if (editing) {
    return (
      <TripEdit name={trip.name} rows={rows} onClose={() => setEditing(false)} onRemoved={() => router.back()}
        onSaved={saved => { setEditing(false); if (saved !== name) router.replace(tripHref(saved)); }} />
    );
  }

  const total = Math.max(0, trip.totalMinor);
  const spent = Math.max(1, trip.byCategory.reduce((sum, c) => sum + c.amountMinor, 0));
  const leftOut = [
    trip.toReview ? `${trip.toReview} waiting for review` : null,
    trip.foreign ? `${trip.foreign} in another currency` : null,
  ].filter(Boolean).join(' and ');
  const accountName = (id: string | null) => accounts.find(a => a.id === id)?.name;

  return (
    <Screen>
      {back}
      <header className="mb-5 flex min-h-11 items-center gap-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-alt"><MapPin size={17} className="text-muted" /></span>
        <h1 className="min-w-0 flex-1 truncate text-[20px] font-medium text-ink">{trip.name}</h1>
        <button type="button" onClick={() => setEditing(true)} aria-label="Edit trip" className="flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-surface-alt px-3 text-[13px] font-medium text-ink hover:bg-line"><Pencil size={13} />Edit</button>
      </header>

      <p className="text-[13px] text-muted">Spent</p>
      <FitFigure text={formatMoney(total)} size={32} className="mt-1 leading-none text-ink" />
      <p className="mt-2 text-[12px] text-muted">
        {tripDates(trip)}{trip.days > 1 ? <> · {trip.days} days · <span className="font-mono tabular-nums">{formatMoney(Math.round(total / trip.days))}</span> a day</> : null}
      </p>
      {leftOut ? <p className="mt-1 text-[12px] text-warning">Not in the total: {leftOut}</p> : null}

      {trip.byCategory.length ? (
        <>
          <SectionTitle title="By category" />
          <Card>
            <div className="mb-4 flex h-2 gap-0.5 overflow-hidden rounded-full" role="img" aria-label="Share of spending by category">
              {trip.byCategory.map(c => <span key={c.categoryId} style={{ width: `${(c.amountMinor / spent) * 100}%`, backgroundColor: categoryColor(categories.find(x => x.id === c.categoryId)) }} />)}
            </div>
            <ul>
              {trip.byCategory.map(c => {
                const category = categories.find(x => x.id === c.categoryId);
                return (
                  <li key={c.categoryId} className="flex items-center gap-2.5 py-2 text-[13px]">
                    <CategoryIcon category={category} size={28} />
                    <span className="min-w-0 flex-1 truncate">{category?.name ?? 'Misc'}</span>
                    <span className="w-10 text-right font-mono tabular-nums text-subtle">{Math.round((c.amountMinor / spent) * 100)}%</span>
                    <Money minor={c.amountMinor} className="min-w-28 text-right" />
                  </li>
                );
              })}
            </ul>
          </Card>
        </>
      ) : null}

      <SectionTitle title="Transactions" />
      <Link href={tripAddHref(trip.name)} className="mb-4 flex h-11 items-center justify-center gap-1.5 rounded-lg bg-surface-alt text-[14px] font-medium text-ink transition-transform active:scale-[.98]"><Plus size={16} />Add transactions</Link>
      {groupByMonthAndDay(rows, new Date()).flatMap(group => group.days).map(day => (
        <div key={day.key} className="mb-4">
          <h3 className="mb-1.5 px-1 text-[12px] font-medium text-subtle">{day.label}</h3>
          <Card className="px-2 py-1">
            {day.items.map(item => <TransactionItem key={item.id} item={item} category={categories.find(c => c.id === item.category_id)} account={accountName(item.account_id)} />)}
          </Card>
        </div>
      ))}
    </Screen>
  );
}
