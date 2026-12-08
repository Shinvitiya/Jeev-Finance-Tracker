'use client';

import { usePathname } from 'next/navigation';
import { useLayoutEffect, useRef, useSyncExternalStore, type ComponentType } from 'react';
import Accounts from '@/app/accounts/page';
import Activity from '@/app/activity/page';
import Insights from '@/app/insights/page';
import Home from '@/app/page';
import Budgets from '@/app/budgets/page';
import Settings from '@/app/settings/page';

/*
 * A live copy of another page, drawn behind the current one while a gesture moves it: the tab next door during a
 * sideways swipe, or the page under a sheet being swiped down. The gesture moves the current page and places this one,
 * so the next page shows bit by bit with the finger, as on iOS. Once the real page opens (the route changes), the copy
 * goes.
 *
 * Pages that can be shown this way: they render without route parameters and read only the app's data.
 */
const PAGES: Record<string, ComponentType> = {
  '/': Home,
  '/activity': Activity,
  '/budgets': Budgets,
  '/insights': Insights,
  '/settings': Settings,
  '/accounts': Accounts,
};

let shown: string | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach(listener => listener());
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

let layer: HTMLDivElement | null = null;
let content: HTMLDivElement | null = null;
let shade: HTMLDivElement | null = null;
let placement = { x: 0, scrollY: 0, dim: 0 };

function applyPlacement() {
  if (!layer || !content || !shade) return;
  layer.style.translate = `${placement.x}px 0`;
  content.style.translate = `0 ${-placement.scrollY}px`;
  shade.style.opacity = String(placement.dim);
}

/** Starts drawing `path` behind the current page. Returns false for pages that can't be previewed. */
export function showPreview(path: string): boolean {
  if (!(path in PAGES)) return false;
  if (shown !== path) {
    shown = path;
    notify();
  }
  return true;
}

export function hidePreview() {
  if (shown === null) return;
  shown = null;
  notify();
}

/**
 * Where the preview sits: `x` px sideways (0 is in place), scrolled down `scrollY` px, under a black shade of opacity
 * `dim`. Any argument left out keeps its last value.
 */
export function placePreview(next: Partial<typeof placement>) {
  placement = { ...placement, ...next };
  applyPlacement();
}

/** The preview's outer layer, for animating it alongside the current page. Null until it has been drawn. */
export function previewLayer(): HTMLDivElement | null {
  return layer;
}

/** The shade over the preview, for animating it as a sheet closes. */
export function previewShade(): HTMLDivElement | null {
  return shade;
}

/** Draws the preview. Render once, inside the providers the pages need. */
export function PagePreview() {
  const path = useSyncExternalStore(subscribe, () => shown, () => null);
  const pathname = usePathname();
  const layerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const shadeRef = useRef<HTMLDivElement>(null);

  // The real page has opened: drop the copy before the screen is painted, so the two are never seen together.
  useLayoutEffect(() => {
    hidePreview();
  }, [pathname]);

  useLayoutEffect(() => {
    layer = layerRef.current;
    content = contentRef.current;
    shade = shadeRef.current;
    applyPlacement();
    return () => {
      layer = content = shade = null;
    };
  }, [path]);

  const Page = path ? PAGES[path] : null;
  if (!Page) return null;
  return (
    // Behind the page in flow, which has no background of its own, so whatever it doesn't cover shows this.
    <div ref={layerRef} data-page-preview aria-hidden inert className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div ref={contentRef} className="flex min-h-full flex-col">
        <Page />
      </div>
      <div ref={shadeRef} className="absolute inset-0 bg-black opacity-0" />
    </div>
  );
}
