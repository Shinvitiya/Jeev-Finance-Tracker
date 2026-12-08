import { Suspense } from 'react';
import { EditTransaction } from '@/components/transaction-form';

export default function EditTransactionPage({ params }: PageProps<'/transaction/[id]'>) {
  return (
    <Suspense>
      <EditTransaction params={params} />
    </Suspense>
  );
}
