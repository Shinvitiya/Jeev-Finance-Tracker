import { Suspense } from 'react';
import { FormSkeleton } from '@/components/skeleton';
import { FreshForm } from '@/components/fresh-form';
import { TripAdd } from '@/components/trip-add';

/** Adds the transactions of some days to a trip (`?name=<name>`), or starts a new trip without a name. */
export default function AddToTripPage() {
  return <Suspense fallback={<FormSkeleton />}><FreshForm><TripAdd /></FreshForm></Suspense>;
}
