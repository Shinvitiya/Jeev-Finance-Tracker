import { Suspense } from 'react';
import { CostTemplateSheet } from '@/components/cost-template-form';
import { FreshForm } from '@/components/fresh-form';

export default function TemplatePage({ params }: PageProps<'/templates/[id]'>) {
  return (
    <Suspense>
      <FreshForm><CostTemplateSheet params={params} /></FreshForm>
    </Suspense>
  );
}
