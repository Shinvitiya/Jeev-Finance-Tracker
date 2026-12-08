'use client';

import { ChevronLeft } from 'lucide-react';
import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { SHORTCUT_STEPS, ShortcutGuide } from '@/components/shortcut-guide';
import { Header, Screen } from '@/components/ui';

export default function ShortcutGuidePage() {
  // The site's address, known only in the browser; empty while rendering on the server.
  const origin = useSyncExternalStore(() => () => {}, () => window.location.origin, () => '');
  return (
    <Screen>
      <Link href="/settings/automatic-tracking" className="-ml-1 mb-1 flex w-fit items-center gap-0.5 text-[13px] text-muted"><ChevronLeft size={16} />Set up automatic tracking</Link>
      <Header title="Set up the Shortcut" />
      <p className="mb-3 px-1 text-[13px] leading-relaxed text-muted">
        Watch the steps on the phone below, or step through them yourself. You will need the token and address from steps 1 and 2 on the previous page.
      </p>
      <ShortcutGuide host={origin.replace(/^https?:\/\//, '')} />
      <details className="mt-3 rounded-xl border border-line bg-surface px-4 py-3">
        <summary className="cursor-pointer text-[13px] font-medium text-muted">Written steps</summary>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-[13px] text-muted">
          {SHORTCUT_STEPS.map(step => <li key={step.title}><span className="text-ink">{step.title}.</span> {step.detail}</li>)}
        </ol>
      </details>
    </Screen>
  );
}
