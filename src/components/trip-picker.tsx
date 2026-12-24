'use client';

import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { isSameTrip, listTrips, MAX_TRIP_NAME } from '@/core/trips';
import { useFinance } from './finance-provider';
import { Chip, inputClass, Label } from './form-parts';

const RECENT = 5;

/** Chooses the trip or event a transaction belongs to: none, a recent one, or a new name typed in. */
export function TripPicker({ value, onChange }: { value: string | null; onChange: (trip: string | null) => void }) {
  const { transactions } = useFinance();
  const trips = useMemo(() => listTrips(transactions).map(t => t.name), [transactions]);
  const [typing, setTyping] = useState(false);
  // The one already chosen is always offered, however old it is.
  const recent = trips.slice(0, RECENT);
  const shown = value && !typing && !recent.some(name => isSameTrip(name, value)) ? [value, ...recent] : recent;

  const choose = (trip: string | null) => { setTyping(false); onChange(trip); };

  return (
    <div className="mb-5">
      <Label htmlFor={typing ? 'trip-name' : undefined}>Trip or event (optional)</Label>
      <div className="flex flex-wrap gap-2">
        <Chip selected={!typing && value === null} onClick={() => choose(null)}>None</Chip>
        {shown.map(name => <Chip key={name} selected={!typing && isSameTrip(name, value)} onClick={() => choose(name)}><span className="max-w-48 truncate">{name}</span></Chip>)}
        <Chip selected={typing} onClick={() => { setTyping(true); onChange(null); }}><Plus size={14} />New</Chip>
      </div>
      {typing ? (
        <input id="trip-name" autoFocus value={value ?? ''} maxLength={MAX_TRIP_NAME} onChange={e => onChange(e.target.value || null)}
          placeholder="Kandy trip, Wedding…" className={`${inputClass} mb-0 mt-2`} />
      ) : null}
    </div>
  );
}
