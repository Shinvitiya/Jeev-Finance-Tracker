'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useLayoutEffect } from 'react';
import { rubberBand, swipeOutcome, TAB_PATHS } from '@/core/tabs';
import { selectionTick } from './haptics';
import { resetPagePositions, visibleMain } from './page-main';
import { hidePreview, placePreview, previewLayer, showPreview } from './page-preview';
import { useGoToTab } from './tab-history';

/** A finger must move this far (px) before the swipe decides whether it is sideways or a scroll. */
const LOCK_PX = 10;
/** Touches starting here are left alone: the tab bar has its own drag, dialogs and form fields their own gestures. */
const IGNORE = 'nav, [role="dialog"], input, textarea, select, [data-no-swipe]';
/** How long the pages (and the tab bar's marker) take to finish sliding after the finger lifts, in ms. */
export const TAB_SWIPE_SETTLE_MS = 280;
const SETTLE_MS = TAB_SWIPE_SETTLE_MS;
const SETTLE_EASING = 'cubic-bezier(.2,.8,.2,1)';
/** Window event telling the tab bar where the page swipe is, so its marker moves with the pages. */
export const TAB_SWIPE_EVENT = 'jeev:tab-swipe';
export interface TabSwipeDetail {
  /** Where the marker should be, in tabs: 2.5 is halfway between the third and fourth. */
  position: number;
  /** `move` follows the finger; `settle` glides to `position` over `SETTLE_MS`, `commit` when that tab opens. */
  phase: 'move' | 'settle';
  commit?: boolean;
}
function announce(detail: TabSwipeDetail) {
  window.dispatchEvent(new CustomEvent<TabSwipeDetail>(TAB_SWIPE_EVENT, { detail }));
}

/** Whether a touch on `element` belongs to something that scrolls sideways, like the activity filter chips. */
function inSideScroller(element: Element | null): boolean {
  for (let node = element; node && node !== document.body; node = node.parentElement) {
    const overflow = getComputedStyle(node).overflowX;
    if ((overflow === 'auto' || overflow === 'scroll') && node.scrollWidth > node.clientWidth) return true;
  }
  return false;
}

/**
 * Swipe sideways on a main page to move to the tab next to it, like a page view on iOS. The page follows the finger
 * with the neighbouring tab beside it, coming into view as far as the finger has moved. Past the first and last tab it
 * rubber-bands. When the finger lifts after a long enough swipe or a flick, both slide the rest of the way and the
 * neighbour opens; otherwise they slide back. Sub pages are left to the iPhone's own back swipe.
 */
export function TabSwipe() {
  const pathname = usePathname();
  const goToTab = useGoToTab();

  // Whatever moved the last page (a swipe here, or a sheet swiped closed), the new one starts in place.
  useLayoutEffect(() => {
    resetPagePositions();
  }, [pathname]);

  useEffect(() => {
    let swipe: {
      index: number;
      main: HTMLElement;
      startX: number;
      startY: number;
      x: number;
      time: number;
      velocity: number;
      sideways: boolean | null;
    } | null = null;
    /** Removing the copy after a cancelled swipe slides back, called off if a new swipe needs it first. */
    let hiding: ReturnType<typeof setTimeout> | undefined;

    const onStart = (event: TouchEvent) => {
      swipe = null;
      if (event.touches.length !== 1) return;
      const index = (TAB_PATHS as readonly string[]).indexOf(window.location.pathname);
      const main = visibleMain();
      const target = event.target instanceof Element ? event.target : null;
      if (index < 0 || !main || target?.closest(IGNORE) || inSideScroller(target)) return;
      const touch = event.touches[0];
      swipe = { index, main, startX: touch.clientX, startY: touch.clientY, x: touch.clientX, time: event.timeStamp, velocity: 0, sideways: null };
    };

    const onMove = (event: TouchEvent) => {
      if (!swipe) return;
      const touch = event.touches[0];
      const dx = touch.clientX - swipe.startX;
      if (swipe.sideways === null) {
        const dy = touch.clientY - swipe.startY;
        if (Math.hypot(dx, dy) < LOCK_PX) return;
        swipe.sideways = Math.abs(dx) > Math.abs(dy);
        if (!swipe.sideways) {
          swipe = null;
          return;
        }
        clearTimeout(hiding);
        swipe.main.getAnimations().forEach(animation => animation.cancel());
        previewLayer()?.getAnimations().forEach(animation => animation.cancel());
      }
      // Hold the page still vertically while it moves sideways.
      if (event.cancelable) event.preventDefault();
      const elapsed = event.timeStamp - swipe.time;
      if (elapsed > 0) swipe.velocity = (touch.clientX - swipe.x) / elapsed;
      swipe.x = touch.clientX;
      swipe.time = event.timeStamp;

      const width = window.innerWidth;
      const side = dx < 0 ? 1 : -1;
      const neighbour = swipe.index + side;
      const atEnd = neighbour < 0 || neighbour >= TAB_PATHS.length;
      const offset = atEnd ? rubberBand(dx, width) : dx;
      swipe.main.style.translate = `${offset}px 0`;
      announce({ position: swipe.index - offset / width, phase: 'move' });
      if (atEnd) hidePreview();
      else if (showPreview(TAB_PATHS[neighbour])) placePreview({ x: offset + side * width, scrollY: 0, dim: 0 });
    };

    const onEnd = (event: TouchEvent) => {
      const current = swipe;
      swipe = null;
      if (!current?.sideways) return;
      const { main, index } = current;
      const width = window.innerWidth;
      const offset = current.x - current.startX;
      const side = offset < 0 ? 1 : -1;
      const pageFrom = main.style.translate || '0px 0';
      const preview = previewLayer();
      const previewFrom = preview?.style.translate || `${side * width}px 0`;
      // A finger that stopped before lifting isn't flicking.
      const velocity = event.timeStamp - current.time > 100 ? 0 : current.velocity;
      const outcome = swipeOutcome({ offset, velocity, width, index });
      const timing = { duration: SETTLE_MS, easing: SETTLE_EASING };

      if (!outcome) {
        main.style.translate = '';
        main.animate([{ translate: pageFrom }, { translate: '0 0' }], timing);
        placePreview({ x: side * width });
        announce({ position: index, phase: 'settle' });
        preview?.animate([{ translate: previewFrom }, { translate: `${side * width}px 0` }], timing);
        hiding = setTimeout(hidePreview, SETTLE_MS);
        return;
      }
      selectionTick();
      announce({ position: index + outcome, phase: 'settle', commit: true });
      main.style.translate = `${-outcome * width}px 0`;
      main.animate([{ translate: pageFrom }, { translate: `${-outcome * width}px 0` }], timing);
      placePreview({ x: 0 });
      preview?.animate([{ translate: previewFrom }, { translate: '0 0' }], timing);
      // Open the real page once the copy is in place; the copy goes as it opens. On a timer rather than the animation's
      // end, which never comes if the app is put away mid-swipe.
      setTimeout(() => goToTab(TAB_PATHS[index + outcome]), SETTLE_MS);
    };

    document.addEventListener('touchstart', onStart, { passive: true });
    // Not passive, so a sideways swipe can stop the page scrolling.
    document.addEventListener('touchmove', onMove, { passive: false });
    document.addEventListener('touchend', onEnd, { passive: true });
    document.addEventListener('touchcancel', onEnd, { passive: true });
    return () => {
      clearTimeout(hiding);
      document.removeEventListener('touchstart', onStart);
      document.removeEventListener('touchmove', onMove);
      document.removeEventListener('touchend', onEnd);
      document.removeEventListener('touchcancel', onEnd);
    };
  }, [goToTab]);

  return null;
}
