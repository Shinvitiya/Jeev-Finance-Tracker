import { Suspense } from 'react';
import { DetailSkeleton } from '@/components/skeleton';
import { EditBill } from '@/components/bill-form';

export default function EditBillPage() {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <EditBill />
    </Suspense>
  );
}
