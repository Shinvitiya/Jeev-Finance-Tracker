import { Suspense } from 'react';
import { FormSkeleton } from '@/components/skeleton';
import { EditAccount } from '@/components/account-form';

export default function EditAccountPage({ params }: PageProps<'/accounts/[id]/edit'>) {
  return (
    <Suspense fallback={<FormSkeleton />}>
      <EditAccount params={params} />
    </Suspense>
  );
}
