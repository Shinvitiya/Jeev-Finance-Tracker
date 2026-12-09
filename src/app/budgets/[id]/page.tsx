import { Suspense } from 'react';
import { EditBudget } from '@/components/budget-form';

export default function EditBudgetPage({ params }: PageProps<'/budgets/[id]'>) {
  return (
    <Suspense>
      <EditBudget params={params} />
    </Suspense>
  );
}
