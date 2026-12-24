'use client';

import { Pencil, Plus } from 'lucide-react';
import Link from 'next/link';
import { CategoryIcon } from '@/components/category-icon';
import { editTemplateHref } from '@/components/cost-template-form';
import { useFinance } from '@/components/finance-provider';
import { Card, EmptyState, Header, Money, Screen } from '@/components/ui';
import { itemsSummary, itemsTotal, parseItems } from '@/core/cost-templates';

export default function Templates() {
  const { categories, costTemplates } = useFinance();
  return (
    <Screen>
      <Header title="Templates" right={
        <Link href="/templates/new" aria-label="Add template" className="flex size-8 items-center justify-center rounded-full bg-surface-alt text-ink hover:bg-line"><Plus size={16} /></Link>
      } />
      <Card className="px-4 py-1">
        {costTemplates.length ? costTemplates.map(template => {
          const items = parseItems(template.items_json);
          const pictured = [...new Set(items.map(item => item.category_id))].slice(0, 3).map(id => categories.find(c => c.id === id));
          const summary = itemsSummary(items);
          return (
            <div key={template.id} className="-mx-2 flex items-center gap-1">
            <Link href={`/templates/${template.id}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-surface-alt active:bg-surface-alt">
              <span className="flex -space-x-1">
                {pictured.map((category, i) => <span key={category?.id ?? i} className="rounded-lg ring-2 ring-surface"><CategoryIcon category={category} size={28} /></span>)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-medium text-ink">{template.name}</span>
                <span className="block truncate text-[12px] text-muted">{summary === template.name ? pictured[0]?.name ?? 'No category' : summary}</span>
              </span>
              <Money minor={itemsTotal(items)} currency={template.currency} className="text-[13px] font-medium" />
            </Link>
            <Link href={editTemplateHref(template.id)} aria-label={`Edit ${template.name}`} className="flex size-10 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-alt hover:text-ink active:bg-surface-alt"><Pencil size={15} /></Link>
            </div>
          );
        }) : <EmptyState title="No templates" body="Group costs you often pay together, like the bus fares and snack of a trip to the gym, and log them in one go" />}
      </Card>
    </Screen>
  );
}
