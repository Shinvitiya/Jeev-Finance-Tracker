'use client';

import { useRouter } from 'next/navigation';
import { Fragment, type ReactNode } from 'react';

/**
 * Wraps a "new" form so it starts empty each time it is opened. Next keeps pages you have left alive but hidden, which would
 * otherwise bring back whatever was typed (or just saved) the last time. `bfcacheId` changes on every fresh navigation to the
 * page and stays the same when you come back with the browser's back button, so a half finished form is still there then.
 */
export function FreshForm({ children }: { children: ReactNode }) {
  const { bfcacheId } = useRouter();
  return <Fragment key={bfcacheId}>{children}</Fragment>;
}
