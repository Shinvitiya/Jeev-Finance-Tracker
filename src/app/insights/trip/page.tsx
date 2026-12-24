import { Suspense } from 'react';
import { DetailSkeleton } from '@/components/skeleton';
import { FreshForm } from '@/components/fresh-form';
import { TripDetail } from '@/components/trips';

/** One trip or event (`?name=<name>`). A single static page, so it opens offline. */
export default function TripPage() {
  return <Suspense fallback={<DetailSkeleton />}><FreshForm><TripDetail /></FreshForm></Suspense>;
}
