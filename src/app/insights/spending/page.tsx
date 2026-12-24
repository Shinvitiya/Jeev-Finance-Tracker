import { Suspense } from 'react';
import { DetailSkeleton } from '@/components/skeleton';
import { SpendingDetail } from '@/components/spending-detail';

/** Spending in one category (`?category=<id>`, or `none`) or at one merchant (`?merchant=<name>`). A single static page, so it opens offline. */
export default function SpendingPage() {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <SpendingDetail />
    </Suspense>
  );
}
