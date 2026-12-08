'use client';

import { Check, ChevronLeft } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSyncExternalStore } from 'react';
import { InstallWalkthrough } from '@/components/install-prompt';
import { Header, Screen } from '@/components/ui';
import type { InstallPlatform } from '@/core/install-platform';
import { hideInstallHelp, useInstallHelp } from '@/lib/install-help';

const WRITTEN_STEPS: Record<InstallPlatform, string[]> = {
  ios: [
    'Open Jeev in Safari.',
    'Tap the Share button in the toolbar (the square with an arrow pointing up).',
    'Scroll down and choose Add to Home Screen.',
    'Tap Add. Jeev now opens from your home screen like an app.',
  ],
  android: [
    'Open Jeev in Chrome.',
    'Tap the menu (three dots) at the top right.',
    'Choose Add to home screen, or Install app.',
    'Tap Install. Jeev now opens from your home screen like an app.',
  ],
};

export default function InstallHelp() {
  const router = useRouter();
  const { platform, show } = useInstallHelp();
  // The site's address, known only in the browser; empty while rendering on the server.
  const host = useSyncExternalStore(() => () => {}, () => window.location.host, () => '');

  function alreadyAdded() {
    hideInstallHelp();
    router.replace('/settings');
  }

  return (
    <Screen>
      <Link href="/settings" className="-ml-1 mb-1 flex w-fit items-center gap-0.5 text-[13px] text-muted"><ChevronLeft size={16} />Settings</Link>
      <Header title="Add to Home Screen" />

      {platform ? (
        <>
          <p className="mb-3 px-1 text-[13px] leading-relaxed text-muted">
            Jeev opens full screen from your home screen and keeps working offline. Watch the steps on the phone below, or step through them yourself.
          </p>
          <InstallWalkthrough platform={platform} host={host} direct={false} />
          <details className="mt-3 rounded-xl border border-line bg-surface px-4 py-3">
            <summary className="cursor-pointer text-[13px] font-medium text-muted">Written steps</summary>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-[13px] text-muted">
              {WRITTEN_STEPS[platform].map(step => <li key={step}>{step}</li>)}
            </ol>
          </details>
          {show ? (
            <>
              <button type="button" onClick={alreadyAdded}
                className="mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-surface-alt text-[14px] font-medium text-ink">
                <Check size={16} />I already added it
              </button>
              <p className="mt-2 px-1 text-center text-[12px] text-subtle">This takes the Install row out of Settings on this browser.</p>
            </>
          ) : (
            <p className="mt-5 px-1 text-center text-[12px] text-subtle">You are using Jeev from your home screen, or marked it as added, so there is nothing more to do.</p>
          )}
        </>
      ) : (
        <p className="px-1 text-[13px] leading-relaxed text-muted">
          Open Jeev in your phone&apos;s browser to add it to your home screen. This guide is for iPhone and Android.
        </p>
      )}
    </Screen>
  );
}
