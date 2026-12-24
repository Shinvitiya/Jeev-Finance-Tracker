'use client';

import { ChevronLeft, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, type ComponentProps, type MouseEvent } from 'react';
import { nextStack, stepsBackTo } from '@/core/history-stack';
import { motionFor, type How } from '@/core/page-motion';
import { isTabRoot, pathOf, TAB_PATHS } from '@/core/tabs';
import { notePage, noteScrolledPart, pageAt, resetPagePositions } from './page-main';
import { holdPage, playPageMotion } from './page-motion';
import { takePop } from './popped';

/*
 * Back history that behaves like an iOS app's tabs. The iPhone's swipe from the left edge goes back in the browser's
 * history, so the main pages must never stack on each other: moving between them replaces the page. Then on a main page
 * there's nothing to go back to and the swipe does nothing, which leaves sideways swipes free to move between tabs.
 * Sub pages still stack on the main page they were opened from, so the back swipe closes them.
 *
 * `stack` holds the sub pages open above the current main page. Opening a main page from a sub page first goes back through
 * them, so they don't stay behind it in the history.
 *
 * It also moves the pages as they change (see `page-motion.ts`), and puts each one back where it was scrolled to.
 */
let stack: string[] = [];
let replaced = false;
let current: string | null = null;
/** The page before this one, and how far down each page was last scrolled. */
let previous: string | null = null;
const scrolled = new Map<string, number>();

/** A note about the next page change, which only counts if that change comes soon: a stale one would colour an unrelated change. */
function note() {
  let at = -Infinity;
  return { set: () => { at = performance.now(); }, take: () => { const fresh = performance.now() - at < 3000; at = -Infinity; return fresh; } };
}
/** Jeev itself went back. Otherwise it was the iPhone's own back swipe, which has already moved the pages. */
const askedBack = note();
/** A gesture has already moved the pages. */
const moved = note();
/** Return to where the main page was scrolled to, as switching tabs does. */
const keepPlace = note();
/** The main page being opened by first going back to another one. */
let passingTo: string | null = null;
/** The page that change started on, held on screen meanwhile. */
let passingFrom: { main: HTMLElement; scrollY: number; path: string } | null = null;

/** The page this one was opened from. */
export function previousPage(): string | null {
  return previous;
}

/** How far down a page was when it was last on screen. */
export function scrollOf(path: string): number {
  return scrolled.get(path) ?? 0;
}

/** What is left to do once the page on top has gone, like deleting what it showed. */
let onceGone: (() => void) | null = null;
function finishLeaving() {
  const run = onceGone;
  onceGone = null;
  run?.();
}

/** Scrolls the page that has just opened to where it was left. One that has to be built again isn't tall enough at first, so it keeps trying. */
let placing = 0;
function returnTo(scrollY: number) {
  cancelAnimationFrame(placing);
  const until = performance.now() + 600;
  const place = () => {
    window.scrollTo(0, scrollY);
    if (window.scrollY < scrollY - 1 && performance.now() < until) placing = requestAnimationFrame(place);
  };
  place();
}

/** Tells the next page change that a gesture has already moved the pages into place. */
export function pagesAlreadyMoved() {
  moved.set();
}

/** Keeps track of the sub pages stacked in the back history, and moves the pages as they change. Render once, after the pages. */
export function TabHistory() {
  const pathname = usePathname();

  useEffect(() => {
    // Kept by the page on screen and not by the address, which changes a moment before the page does.
    const onScroll = (event: Event) => {
      if (event.target === document) { if (current !== null) scrolled.set(current, window.scrollY); }
      else if (event.target instanceof Element) noteScrolledPart(event.target);
    };
    const onTouch = () => {
      cancelAnimationFrame(placing);
      if (current !== null) notePage(current);
    };
    document.addEventListener('scroll', onScroll, { passive: true, capture: true });
    // Whatever leads to another page starts with one of these.
    document.addEventListener('pointerdown', onTouch, { passive: true, capture: true });
    document.addEventListener('keydown', onTouch, { capture: true });
    return () => {
      document.removeEventListener('scroll', onScroll, { capture: true });
      document.removeEventListener('pointerdown', onTouch, { capture: true });
      document.removeEventListener('keydown', onTouch, { capture: true });
    };
  }, []);

  // Before the new page is painted, so it is never seen out of place.
  useLayoutEffect(() => {
    if (current === null) { current = pathname; return; }
    if (pathname === current) return;
    const from = current;
    const pop = takePop();
    const [asked, still, keep] = [askedBack.take() || pop === 'unmoved', moved.take(), keepPlace.take()];
    const how: How = pop ? 'back' : replaced ? 'replaced' : 'opened';
    stack = nextStack(stack, pathname, how, isTabRoot(pathname));
    previous = from;
    current = pathname;
    replaced = false;
    resetPagePositions();

    const old = pageAt(from);
    const scrollY = scrollOf(from);
    if (how === 'back' || keep) returnTo(scrollOf(pathname));
    else cancelAnimationFrame(placing);
    if (passingTo !== null && passingTo !== pathname) {
      if (old) { passingFrom = { main: old, scrollY, path: from }; holdPage(old, scrollY); }
      return;
    }
    passingTo = null;
    const start = passingFrom ?? (old ? { main: old, scrollY, path: from } : null);
    passingFrom = null;
    if (start && !still && (how !== 'back' || asked)) {
      const tab = (path: string) => (TAB_PATHS as readonly string[]).indexOf(path);
      playPageMotion(motionFor(start.path, pathname, start.path === from ? how : 'opened'), start.main, start.scrollY, tab(pathname) < tab(start.path) ? -1 : 1);
    }
    notePage(pathname);
    setTimeout(finishLeaving, 0);
  }, [pathname]);

  return null;
}

/**
 * Opens a main page the way a tab does: replacing the current page, after closing any sub pages on top. It comes back where it was
 * scrolled to, unless the link asks for a certain view of it. Asking for the page already open goes to its top.
 */
export function useGoToTab() {
  const router = useRouter();
  return useCallback((href: string) => {
    const here = () => window.location.pathname + window.location.search;
    const open = () => {
      if (here() === href) return;
      const plain = pathOf(href) === href;
      if (plain && window.location.pathname !== href) keepPlace.set();
      router.replace(href, { scroll: !plain });
    };
    if (stack.length > 0) {
      const steps = stack.length;
      stack = [];
      passingTo = pathOf(href);
      askedBack.set();
      // Once back on the main page the sub pages were opened from, swap it for the one wanted.
      window.addEventListener('popstate', () => { setTimeout(open, 0); }, { once: true });
      window.history.go(-steps);
      return;
    }
    if (window.location.pathname === pathOf(href)) window.scrollTo({ top: 0, behavior: 'smooth' });
    open();
  }, [router]);
}

/**
 * Closes the page on top. If the app was opened on it there is nothing to go back to, so Home takes its place. `then` runs once it
 * has gone: deleting something any sooner would turn its page into "not found" on the way out.
 */
export function useGoBack() {
  const router = useRouter();
  return useCallback((then?: unknown) => {
    // Also used as a click handler, which passes the click.
    if (typeof then === 'function') {
      finishLeaving();
      onceGone = then as () => void;
      setTimeout(finishLeaving, 600);
    }
    if (stack.length > 0) {
      askedBack.set();
      window.history.back();
      return;
    }
    replaced = true;
    router.replace('/');
  }, [router]);
}

/** Opens a page in place of the current one, as when a form has made the thing the page shows. */
export function useReplacePage() {
  const router = useRouter();
  return useCallback((href: string) => { replaced = true; router.replace(href); }, [router]);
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
    if (steps > 0) {
      askedBack.set();
      return window.history.go(-steps);
    }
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
  const goBack = useGoBack();
  return (
    <button type="button" aria-label={label} onClick={goBack} className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-alt text-ink transition-transform hover:bg-line active:scale-95"><X size={18} /></button>
  );
}
