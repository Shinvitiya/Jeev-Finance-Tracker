'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, type ComponentType } from 'react';

interface Props {
  /** The query parameter a link uses to ask for a certain view, like `review` in `/activity?review=1`. */
  param: string;
  /** The page. It gets the parameter's value when it opens, or null for a plain visit. */
  page: ComponentType<{ linked: string | null }>;
}

function Linked({ param, page: Page }: Props) {
  const { bfcacheId } = useRouter();
  const linked = useSearchParams().get(param);
  return <Page key={linked === null ? 'plain' : bfcacheId} linked={linked} />;
}

/**
 * A main page that a link can open on a certain view. Next keeps pages you have left alive, so without a new key the link would
 * show whatever view was left there; a plain visit from the tab bar does keep it. The value comes from the router because
 * `window.location` still holds the previous page's address while the new page first renders.
 */
export function LinkedPage(props: Props) {
  return <Suspense><Linked {...props} /></Suspense>;
}
