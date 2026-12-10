import { Suspense } from 'react';
import { EditIou } from '@/components/iou-form';

export default function EditIouPage({ params }: PageProps<'/owed/[id]'>) {
  return (
    <Suspense>
      <EditIou params={params} />
    </Suspense>
  );
}
