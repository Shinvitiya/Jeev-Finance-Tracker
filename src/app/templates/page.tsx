'use client';

import { Layers, Pencil, Plus } from 'lucide-react';
import Link from 'next/link';
import { editTemplateHref } from '@/components/cost-template-form';
import { useFinance } from '@/components/finance-provider';
import { TemplateSummary } from '@/components/template-picker';
import { Card, EmptyState, Header, Screen } from '@/components/ui';

export default function Templates() {
  const { costTemplates } = useFinance();
  return (
    <Screen>
      <Header title="Templates" right={
        <Link href="/templates/new" aria-label="Add template" className="flex size-9 items-center justify-center rounded-full bg-surface-alt text-ink hover:bg-line"><Plus size={18} /></Link>
      } />
      <Card className="px-4 py-1">
        {costTemplates.length ? costTemplates.map(template => (
          <div key={template.id} className="-mx-2 flex items-center gap-1">
            <Link href={`/templates/${template.id}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-surface-alt active:bg-surface-alt">
              <TemplateSummary template={template} />
            </Link>
            <Link href={editTemplateHref(template.id)} aria-label={`Edit ${template.name}`} className="flex size-10 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-alt hover:text-ink active:bg-surface-alt"><Pencil size={15} /></Link>
          </div>
        )) : <EmptyState icon={Layers} title="No templates" body="Group costs you often pay together, like the bus fares and snack of a trip to the gym, and log them in one go" action={{ label: 'Make a template', href: '/templates/new' }} />}
      </Card>
    </Screen>
  );
}
