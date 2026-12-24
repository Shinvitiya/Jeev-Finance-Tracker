import { Suspense } from 'react';
import { FormSkeleton } from '@/components/skeleton';
import { CostTemplateSheet } from '@/components/cost-template-form';
import { FreshForm } from '@/components/fresh-form';

export default function TemplatePage() {
  return (
    <Suspense fallback={<FormSkeleton />}>
      <FreshForm><CostTemplateSheet /></FreshForm>
    </Suspense>
  );
}
