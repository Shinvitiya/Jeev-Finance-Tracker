import { Suspense } from 'react';
import { FreshForm } from '@/components/fresh-form';
import { EditTransaction } from '@/components/transaction-form';

export default function EditTransactionPage({ params }: PageProps<'/transaction/[id]'>) {
  return (
    <Suspense>
      <FreshForm><EditTransaction params={params} /></FreshForm>
    </Suspense>
  );
}
