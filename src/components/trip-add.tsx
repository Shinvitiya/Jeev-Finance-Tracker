'use client';

import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { todayLocal } from '@/core/local-date';
import { formatMoney } from '@/core/money';
import { spendMinor } from '@/core/spending-detail';
import { cleanTripName, knownTripName, listTrips, MAX_TRIP_NAME, tripCandidates, tripTransactions } from '@/core/trips';
import { DateField } from './date-picker';
import { useFinance } from './finance-provider';
import { inputClass, Label, SheetHeader } from './form-parts';
import { useSwipeToClose } from './swipe-to-close';
import { useGoBack, useReplacePage } from './tab-history';
import { TripTicks } from './trip-ticks';
import { tripHref } from './trips';
import { Card, EmptyState, Screen } from './ui';

/** Adds the spending of a run of days to a trip in one go. Bank SMS arrive without a trip, so this is how most get theirs. */
export function TripAdd() {
  const goBack = useGoBack();
  const replacePage = useReplacePage();
  const existing = useSearchParams().get('name');
  const { transactions, setTrip } = useFinance();
  const today = todayLocal();
  const [trip] = useState(() => (existing ? listTrips(tripTransactions(transactions, existing))[0] : undefined));
  const [name, setName] = useState(existing ?? '');
  const [from, setFrom] = useState(trip?.start ?? today);
  const [to, setTo] = useState(trip?.end ?? today);
  // Only what was ticked or unticked by hand; the rest follows the suggestion, also after the days change.
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  useSwipeToClose(goBack);

  const candidates = tripCandidates(transactions, name, from, to);
  const isOn = (c: (typeof candidates)[number]) => picked[c.transaction.id] ?? c.suggested;
  const chosen = candidates.filter(isOn);
  const total = chosen.reduce((sum, c) => sum + (spendMinor(c.transaction, 'LKR') ?? 0), 0);

  function save(event: React.FormEvent) {
    event.preventDefault();
    if (!cleanTripName(name)) return setError('Give the trip or event a name');
    if (!chosen.length) return setError('Tick at least one transaction');
    setTrip(chosen.map(c => c.transaction.id), name);
    if (existing) goBack(); else replacePage(tripHref(knownTripName(transactions, name)));
  }

  return (
    <Screen>
      <SheetHeader title={existing ? `Add to ${existing}` : 'New trip or event'} onClose={goBack} />
      <form onSubmit={save} noValidate>
        {existing ? null : (
          <>
            <Label htmlFor="new-trip">Name</Label>
            <input id="new-trip" value={name} maxLength={MAX_TRIP_NAME} onChange={e => { setName(e.target.value); setError(null); }} placeholder="Kandy trip, Wedding…" className={inputClass} />
          </>
        )}
        <Label htmlFor="trip-from">First day</Label>
        <DateField id="trip-from" value={from} onChange={value => { setFrom(value); if (value > to) setTo(value); setError(null); }} />
        <Label htmlFor="trip-to">Last day</Label>
        <DateField id="trip-to" value={to} onChange={value => { setTo(value); if (value < from) setFrom(value); setError(null); }} />

        <div className="mb-1.5 flex items-center justify-between px-0.5 text-xs text-muted">
          <span>Spending on these days</span>
          {candidates.length ? (
            <button type="button" className="-my-2 py-2 font-medium text-ink" onClick={() => setPicked(Object.fromEntries(candidates.map(c => [c.transaction.id, chosen.length === 0])))}>
              {chosen.length ? 'Untick all' : 'Tick all'}
            </button>
          ) : null}
        </div>
        <Card className="mb-5 px-3 py-1">
          {candidates.length ? (
            <TripTicks rows={candidates.map(c => ({ transaction: c.transaction, on: isOn(c), note: c.otherTrip ? `Now in ${c.otherTrip}` : null }))}
              onToggle={(id, on) => { setPicked({ ...picked, [id]: on }); setError(null); }} />
          ) : <EmptyState title="Nothing to add" body="Try other days above" />}
        </Card>

        {error ? <p role="alert" className="mb-4 text-sm text-expense">{error}</p> : null}
        <button type="submit" className="h-11 w-full rounded-xl bg-ink text-sm font-medium text-background transition-transform active:scale-[.98]">
          {chosen.length ? `Add ${chosen.length} · ${formatMoney(Math.max(0, total))}` : 'Add'}
        </button>
      </form>
    </Screen>
  );
}
