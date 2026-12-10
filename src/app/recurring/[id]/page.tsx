import { Suspense } from 'react';
import { EditBill } from '@/components/bill-form';

export default function EditBillPage({ params }: PageProps<'/recurring/[id]'>) {
  return (
    <Suspense>
      <EditBill params={params} />
    </Suspense>
  );
}
