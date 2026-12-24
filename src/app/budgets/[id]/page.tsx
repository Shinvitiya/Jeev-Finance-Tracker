import { Suspense } from 'react';
import { FormSkeleton } from '@/components/skeleton';
import { EditBudget } from '@/components/budget-form';

export default function EditBudgetPage() {
  return (
    <Suspense fallback={<FormSkeleton />}>
      <EditBudget />
    </Suspense>
  );
}
