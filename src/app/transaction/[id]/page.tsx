import { Suspense } from 'react';
import { FormSkeleton } from '@/components/skeleton';
import { FreshForm } from '@/components/fresh-form';
import { EditTransaction } from '@/components/transaction-form';

export default function EditTransactionPage() {
  return (
    <Suspense fallback={<FormSkeleton />}>
      <FreshForm><EditTransaction /></FreshForm>
    </Suspense>
  );
}
