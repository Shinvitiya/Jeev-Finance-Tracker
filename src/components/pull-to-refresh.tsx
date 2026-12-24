'use client';

import { ArrowDown, Loader2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useFinance } from './finance-provider';
import { selectionTick } from './haptics';
import { pullIsClaimed, visibleMain } from './page-main';
import { endPageMotion } from './page-motion';
import { useSync } from '@/sync/sync-provider';

/** How far (px) the finger must pull before letting go refreshes. */
const TRIGGER_PX = 64;
/** The page never comes further down than this, however far the finger goes. */
const MAX_PX = 128;
/** Where the page waits while refreshing, and how long it takes to get there and back. */
const HOLD_PX = 52;
const SETTLE_MS = 380;
/** A finger must move this far before it counts as a pull rather than a tap or a sideways swipe. */
const LOCK_PX = 8;
/** The spinner stays at least this long so a fast refresh still visibly happens, in ms. */
const MIN_SPIN_MS = 700;
/** Window event fired after a refresh, so a page that loads its own data can load it again. */
export const REFRESH_EVENT = 'jeev:refresh';
/** Touches starting in these are left alone: fields, dialogs and the tab bar have their own gestures. */
const IGNORE = 'nav, [role="dialog"], [data-overlay], input, textarea, select, [data-no-pull]';

/** Whether something under the finger is scrolled down inside itself, so the pull belongs to it, not the page. */
function inScrolledContainer(element: Element | null): boolean {
  for (let node = element; node && node !== document.body && node !== document.documentElement; node = node.parentElement) {
    const overflow = getComputedStyle(node).overflowY;
    if ((overflow === 'auto' || overflow === 'scroll') && node.scrollTop > 0) return true;
  }
  return false;
}

/**
 * Pull down from the top of any page to sync and reload, like a native app. The installed iPhone app has no browser
 * refresh button, so without this the only way to see new data is to close and reopen it. Render once, inside the providers.
 */
export function PullToRefresh() {
  const { reloadFromStorage } = useFinance();
  const { syncNow } = useSync();
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const latest = useRef({ reloadFromStorage, syncNow });
  useEffect(() => { latest.current = { reloadFromStorage, syncNow }; });
  const busy = useRef(false);

  useEffect(() => {
    let startX = 0;
    let startY = 0;
    let state: 'idle' | 'tracking' | 'pulling' | 'ignored' = 'idle';
    let distance = 0;

    /** The page moves with the pull, making room for the spinner above it. */
    let page: HTMLElement | null = null;
    const settle = (to: number) => {
      if (!page) return;
      const from = getComputedStyle(page).translate;
      page.style.translate = to ? `0 ${to}px` : '';
      page.animate([{ translate: from === 'none' ? '0 0' : from }, { translate: `0 ${to}px` }], { duration: SETTLE_MS, easing: 'cubic-bezier(.32,.72,0,1)' });
      if (!to) page = null;
    };
    const reset = () => { state = 'idle'; distance = 0; setPull(0); settle(0); };

    const start = (event: TouchEvent) => {
      if (busy.current || pullIsClaimed() || event.touches.length !== 1 || window.scrollY > 0) { state = 'ignored'; return; }
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest(IGNORE) || inScrolledContainer(target)) { state = 'ignored'; return; }
      startX = event.touches[0].clientX;
      startY = event.touches[0].clientY;
      state = 'tracking';
    };

    const move = (event: TouchEvent) => {
      if (state !== 'tracking' && state !== 'pulling') return;
      const dx = event.touches[0].clientX - startX;
      const dy = event.touches[0].clientY - startY;
      if (state === 'tracking') {
        if (Math.abs(dx) < LOCK_PX && Math.abs(dy) < LOCK_PX) return;
        // Sideways, or upward, or the page has started to scroll: not a pull.
        if (Math.abs(dx) > Math.abs(dy) || dy < 0 || window.scrollY > 0) { state = 'ignored'; return; }
        state = 'pulling';
        endPageMotion();
        page = visibleMain();
        page?.getAnimations().forEach(animation => animation.cancel());
      }
      if (window.scrollY > 0 || dy <= 0) { reset(); return; }
      // Pulls back harder the further it goes, as the iPhone's own lists do.
      distance = MAX_PX * (1 - Math.exp((-dy * 0.62) / MAX_PX));
      if (page) page.style.translate = `0 ${distance}px`;
      // Keeps the browser's own bounce from fighting the indicator.
      if (event.cancelable) event.preventDefault();
      setPull(distance);
    };

    const end = async () => {
      const pulled = state === 'pulling' && distance >= TRIGGER_PX;
      if (!pulled) { reset(); return; }
      state = 'idle';
      distance = 0;
      setPull(0);
      selectionTick();
      settle(HOLD_PX);
      busy.current = true;
      setRefreshing(true);
      const began = Date.now();
      try {
        await latest.current.syncNow();
        await latest.current.reloadFromStorage();
        window.dispatchEvent(new Event(REFRESH_EVENT));
      } catch { /* the sync status already shows an error; the spinner just stops */ }
      await new Promise(done => setTimeout(done, Math.max(0, MIN_SPIN_MS - (Date.now() - began))));
      busy.current = false;
      setRefreshing(false);
      settle(0);
    };

    document.addEventListener('touchstart', start, { passive: true });
    document.addEventListener('touchmove', move, { passive: false });
    document.addEventListener('touchend', end);
    document.addEventListener('touchcancel', reset);
    return () => {
      document.removeEventListener('touchstart', start);
      document.removeEventListener('touchmove', move);
      document.removeEventListener('touchend', end);
      document.removeEventListener('touchcancel', reset);
    };
  }, []);

  const visible = refreshing || pull > 0;
  const progress = Math.min(1, pull / TRIGGER_PX);
  const offset = refreshing ? 48 : Math.min(56, pull * 0.9);
  return (
    <div
      aria-hidden={!visible}
      role="status"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center"
      style={{
        paddingTop: 'env(safe-area-inset-top)',
        transform: `translateY(${offset - 40}px)`,
        opacity: refreshing ? 1 : progress,
        transition: pull > 0 && !refreshing ? 'none' : 'transform 380ms cubic-bezier(.32,.72,0,1), opacity 220ms',
      }}
    >
      <span className="flex size-9 items-center justify-center rounded-full border border-line bg-surface-alt shadow-lg">
        {refreshing
          ? <Loader2 size={18} className="animate-spin text-muted" />
          : <ArrowDown size={18} className="text-muted transition-transform" style={{ transform: `rotate(${progress >= 1 ? 180 : 0}deg)` }} />}
      </span>
      <span className="sr-only">{refreshing ? 'Refreshing' : ''}</span>
    </div>
  );
}
