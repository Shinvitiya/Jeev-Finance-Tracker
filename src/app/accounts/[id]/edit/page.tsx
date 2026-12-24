import { Suspense } from 'react';
import { FormSkeleton } from '@/components/skeleton';
import { EditAccount } from '@/components/account-form';

export default function EditAccountPage() {
  return (
    <Suspense fallback={<FormSkeleton />}>
      <EditAccount />
    </Suspense>
  );
}
