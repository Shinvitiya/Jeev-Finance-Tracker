import { Suspense } from 'react';
import { FormSkeleton } from '@/components/skeleton';
import { EditBudget } from '@/components/budget-form';

export default function EditBudgetPage({ params }: PageProps<'/budgets/[id]'>) {
  return (
    <Suspense fallback={<FormSkeleton />}>
      <EditBudget params={params} />
    </Suspense>
  );
}
