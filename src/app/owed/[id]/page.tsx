import { Suspense } from 'react';
import { DetailSkeleton } from '@/components/skeleton';
import { EditIou } from '@/components/iou-form';

export default function EditIouPage() {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <EditIou />
    </Suspense>
  );
}
