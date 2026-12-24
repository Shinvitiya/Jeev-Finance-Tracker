import { Suspense } from 'react';
import { CheckBalance } from '@/components/balance-check';
import { FreshForm } from '@/components/fresh-form';
import { FormSkeleton } from '@/components/skeleton';

export default function CheckBalancePage() {
  return (
    <Suspense fallback={<FormSkeleton />}>
      <FreshForm><CheckBalance /></FreshForm>
    </Suspense>
  );
}
