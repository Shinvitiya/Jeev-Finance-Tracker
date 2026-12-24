'use client';

import { ChevronLeft, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, type ComponentProps, type MouseEvent } from 'react';
import { nextStack, stepsBackTo } from '@/core/history-stack';
import { isTabRoot } from '@/core/tabs';

/*
 * Back history that behaves like an iOS app's tabs. The iPhone's swipe from the left edge goes back in the browser's
 * history, so the main pages must never stack on each other: moving between them replaces the page. Then on a main page
 * there's nothing to go back to and the swipe does nothing, which leaves sideways swipes free to move between tabs.
 * Sub pages still stack on the main page they were opened from, so the back swipe closes them.
 *
 * `stack` holds the sub pages open above the current main page. Opening a main page from a sub page first goes back through
 * them, so they don't stay behind it in the history.
 */
let stack: string[] = [];
let popped = false;
let replaced = false;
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
      stack = nextStack(stack, pathname, popped ? 'back' : replaced ? 'replaced' : 'opened', isTabRoot(pathname));
      previous = current;
    }
    current = pathname;
    popped = false;
    replaced = false;
  }, [pathname]);

  return null;
}

/** Opens a main page the way a tab does: replacing the current page, after closing any sub pages on top. */
export function useGoToTab() {
  const router = useRouter();
  return useCallback((href: string) => {
    const here = () => window.location.pathname + window.location.search;
    if (stack.length > 0) {
      const steps = stack.length;
      stack = [];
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

/** Goes back to a page this one was opened from. If it isn't underneath, as when the app opened here, it takes this one's place. */
export function useBackTo() {
  const router = useRouter();
  return useCallback((href: string) => {
    const steps = stepsBackTo(stack, href);
    if (steps > 0) return window.history.go(-steps);
    replaced = true;
    router.replace(href);
  }, [router]);
}

/** The "‹ Settings" line above the title of a page inside another. */
export function BackLink({ href, children }: { href: string; children: string }) {
  const backTo = useBackTo();
  return (
    <Link href={href} className="-ml-1 mb-1 flex w-fit items-center gap-0.5 text-sm text-muted"
      onClick={event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        backTo(href);
      }}>
      <ChevronLeft size={16} aria-hidden />{children}
    </Link>
  );
}

/** Closes a page to the one it was opened from, or to Home when the app opened on it. */
export function CloseButton({ label }: { label: string }) {
  const router = useRouter();
  const goToTab = useGoToTab();
  return (
    <button type="button" aria-label={label} onClick={() => (stack.length > 0 ? router.back() : goToTab('/'))} className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-alt text-ink transition-transform hover:bg-line active:scale-95"><X size={18} /></button>
  );
}
