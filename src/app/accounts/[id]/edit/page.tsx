import { Suspense } from 'react';
import { EditAccount } from '@/components/account-form';

export default function EditAccountPage({ params }: PageProps<'/accounts/[id]/edit'>) {
  return (
    <Suspense>
      <EditAccount params={params} />
    </Suspense>
  );
}
