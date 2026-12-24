'use client';

import { useState } from 'react';
import { cleanTripName, isSameTrip, listTrips, MAX_TRIP_NAME } from '@/core/trips';
import type { TransactionRow } from '@/core/types';
import { useConfirm } from './confirm-dialog';
import { useFinance } from './finance-provider';
import { inputClass, Label, SheetHeader } from './form-parts';
import { TripTicks } from './trip-ticks';
import { Card, Screen } from './ui';

/** Edits a trip: its name, which of its transactions stay in it, or removing it altogether. Transactions are never deleted. */
export function TripEdit({ name: original, rows, onClose, onSaved, onRemoved }: {
  name: string;
  rows: TransactionRow[];
  onClose: () => void;
  /** Gets the name the trip has now. */
  onSaved: (name: string) => void;
  onRemoved: () => void;
}) {
  const { transactions, setTrip, renameTrip } = useFinance();
  const { confirm, dialog } = useConfirm();
  const [name, setName] = useState(original);
  const [off, setOff] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  function save(event: React.FormEvent) {
    event.preventDefault();
    const clean = cleanTripName(name);
    if (!clean) return setError('Give the trip or event a name');
    const leaving = rows.filter(t => off.has(t.id)).map(t => t.id);
    if (leaving.length === rows.length) return setError('Keep at least one transaction, or remove the trip below');
    const other = listTrips(transactions).find(t => !isSameTrip(t.name, original) && isSameTrip(t.name, clean));
    const apply = () => {
      if (leaving.length) setTrip(leaving, null);
      const saved = other?.name ?? clean;
      if (saved !== original) renameTrip(original, saved);
      onSaved(saved);
    };
    if (!other) return apply();
    confirm({
      title: `Join with ${other.name}?`, body: 'You already have a trip with this name. The two become one and can only be separated by hand.',
      confirmLabel: 'Join', onConfirm: apply,
    });
  }

  function remove() {
    confirm({
      title: `Remove ${original}?`, body: 'Its transactions stay in Activity. Only the trip name is taken off them.', confirmLabel: 'Remove', destructive: true,
      onConfirm: () => { setTrip(rows.map(t => t.id), null); onRemoved(); },
    });
  }

  return (
    <Screen>
      {dialog}
      <SheetHeader title="Edit trip" onClose={onClose} />
      <form onSubmit={save} noValidate>
        <Label htmlFor="trip-rename">Name</Label>
        <input id="trip-rename" value={name} maxLength={MAX_TRIP_NAME} onChange={e => { setName(e.target.value); setError(null); }} className={inputClass} />
        <p className="mb-1.5 px-0.5 text-[12px] text-muted">Untick what doesn&apos;t belong</p>
        <Card className="mb-5 px-3 py-1">
          <TripTicks rows={rows.map(transaction => ({ transaction, on: !off.has(transaction.id) }))} onToggle={(id, on) => {
            const next = new Set(off);
            if (on) next.delete(id); else next.add(id);
            setOff(next);
            setError(null);
          }} />
        </Card>
        {error ? <p role="alert" className="mb-4 text-[13px] text-expense">{error}</p> : null}
        <button type="submit" className="h-11 w-full rounded-lg bg-ink text-[14px] font-medium text-background transition-transform active:scale-[.98]">Save changes</button>
        <button type="button" onClick={remove} className="mt-2 h-11 w-full text-[14px] font-medium text-expense">Remove trip</button>
      </form>
    </Screen>
  );
}
