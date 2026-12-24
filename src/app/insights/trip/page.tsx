import { Suspense } from 'react';
import { FreshForm } from '@/components/fresh-form';
import { TripDetail } from '@/components/trips';

/** One trip or event (`?name=<name>`). A single static page, so it opens offline. */
export default function TripPage() {
  return <Suspense><FreshForm><TripDetail /></FreshForm></Suspense>;
}
