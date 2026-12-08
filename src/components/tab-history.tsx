'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, type ComponentProps, type MouseEvent } from 'react';
import { isTabRoot } from '@/core/tabs';

/*
 * Back history that behaves like an iOS app's tabs. The iPhone's swipe from the left edge goes back in the browser's
 * history, so the main pages must never stack on each other: moving between them replaces the page. Then on a main page
 * there's nothing to go back to and the swipe does nothing, which leaves sideways swipes free to move between tabs.
 * Sub pages still stack on the main page they were opened from, so the back swipe closes them.
 *
 * `depth` counts the sub pages stacked above the current main page. Opening a main page from a sub page first goes back
 * through them, so they don't stay behind it in the history.
 */
let depth = 0;
let popped = false;
let current: string | null = null;
/** The page before this one, and how far down each page was last scrolled, for drawing it under a closing sheet. */
let previous: string | null = null;
const scrolled = new Map<string, number>();

/** The page this one was opened from, and how far down it was scrolled. */
export function previousPage(): { path: string; scrollY: number } | null {
  return previous === null ? null : { path: previous, scrollY: scrolled.get(previous) ?? 0 };
}

/** Keeps track of the sub pages stacked in the back history. Render once, near the root. */
export function TabHistory() {
  const pathname = usePathname();

  useEffect(() => {
    const onPop = () => { popped = true; };
    const onScroll = () => scrolled.set(window.location.pathname, window.scrollY);
    window.addEventListener('popstate', onPop);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  useEffect(() => {
    if (current !== null && pathname !== current) {
      if (isTabRoot(pathname)) depth = 0;
      // Back from one sub page to another. (Forward is rare in an installed app and counted the same.)
      else if (popped) depth = Math.max(0, depth - 1);
      else depth += 1;
      previous = current;
    }
    current = pathname;
    popped = false;
  }, [pathname]);

  return null;
}

/** Opens a main page the way a tab does: replacing the current page, after closing any sub pages on top. */
export function useGoToTab() {
  const router = useRouter();
  return useCallback((href: string) => {
    const here = () => window.location.pathname + window.location.search;
    if (depth > 0) {
      const steps = depth;
      depth = 0;
      // Once back on the main page the sub pages were opened from, swap it for the one wanted.
      window.addEventListener('popstate', () => {
        setTimeout(() => { if (here() !== href) router.replace(href); }, 0);
      }, { once: true });
      window.history.go(-steps);
      return;
    }
    if (here() !== href) router.replace(href);
  }, [router]);
}

/** A link to a main page, for use inside pages (like Home's "All activity"). Opens it the way a tab does. */
export function TabLink({ href, onClick, ...props }: Omit<ComponentProps<typeof Link>, 'href'> & { href: string }) {
  const goToTab = useGoToTab();
  return (
    <Link
      href={href}
      {...props}
      onClick={(event: MouseEvent<HTMLAnchorElement>) => {
        onClick?.(event);
        if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        goToTab(href);
      }}
    />
  );
}
