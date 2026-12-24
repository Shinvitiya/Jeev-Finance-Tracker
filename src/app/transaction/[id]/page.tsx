import { Suspense } from 'react';
import { FormSkeleton } from '@/components/skeleton';
import { FreshForm } from '@/components/fresh-form';
import { EditTransaction } from '@/components/transaction-form';

export default function EditTransactionPage({ params }: PageProps<'/transaction/[id]'>) {
  return (
    <Suspense fallback={<FormSkeleton />}>
      <FreshForm><EditTransaction params={params} /></FreshForm>
    </Suspense>
  );
}
