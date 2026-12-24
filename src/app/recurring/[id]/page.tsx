import { Suspense } from 'react';
import { DetailSkeleton } from '@/components/skeleton';
import { EditBill } from '@/components/bill-form';

export default function EditBillPage({ params }: PageProps<'/recurring/[id]'>) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <EditBill params={params} />
    </Suspense>
  );
}
