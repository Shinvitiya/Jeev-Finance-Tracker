import { Suspense } from 'react';
import { DetailSkeleton } from '@/components/skeleton';
import { EditIou } from '@/components/iou-form';

export default function EditIouPage({ params }: PageProps<'/owed/[id]'>) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <EditIou params={params} />
    </Suspense>
  );
}
