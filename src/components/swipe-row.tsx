'use client';

import { Trash2 } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { framesDuration, ROW_OPEN_PX, rowEndsOpen, rowOffset, settleFrames } from '@/core/swipe-row';
import { selectionTick } from './haptics';

/** Decided before the tab swipe does (at 10px), so a row that wants the swipe gets it first. */
const LOCK_PX = 8;
const LEAVE_MS = 200;
const COLLAPSE_MS = 240;
const EASING = 'cubic-bezier(.2,.8,.2,1)';

const prefersStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** How the bin looks with the row at `x`: it grows into the space the row leaves, and keeps to the middle of it. */
function binStyle(x: number) {
  const shown = Math.min(1, Math.max(0, x / ROW_OPEN_PX));
  return { opacity: String(Math.min(1, shown * 1.4)), scale: String(0.4 + 0.6 * shown), translate: `${(x - ROW_OPEN_PX) / 2}px 0` };
}
const rowStyle = (x: number) => ({ translate: `${x}px 0` });

/**
 * A list row that slides right under the finger to show a bin. Tapping the bin slides the row away, closes the gap and then calls
 * `onDelete`. Tapping the row, swiping it back, scrolling or touching anything else closes it. A swipe to the left is left to the
 * tab swipe. Put `data-swipe-group` (with its overflow hidden) around a heading and its rows to have
 * the heading go with its last row.
 *
 * Each movement is written straight to the elements, not through React, and letting go plays an animation the browser can run on
 * its own, so it stays smooth while the list is busy.
 */
export function SwipeRow({ label, onDelete, children }: { /** What the bin deletes, read out by screen readers. */ label: string; onDelete: () => void; children: React.ReactNode }) {
  const wrapper = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const bin = useRef<HTMLButtonElement>(null);
  const deleting = useRef(false);
  /** Set by the effect: closes the row if it is open, and says whether it was. */
  const close = useRef<() => boolean>(() => false);

  useEffect(() => {
    const root = wrapper.current!;
    const content = row.current!;
    const button = bin.current!;
    /** Where the row rests or is heading: 0, or open. */
    let rest = 0;
    let drag: { startX: number; startY: number; base: number; x: number; lastX: number; time: number; velocity: number; mine: boolean } | null = null;
    /** A click follows the end of a swipe on some browsers; it must not open the transaction. */
    let swipedAt = -Infinity;

    const place = (x: number) => { Object.assign(content.style, rowStyle(x)); Object.assign(button.style, binStyle(x)); };
    const stop = () => [content, button].forEach(element => element.getAnimations().forEach(animation => animation.cancel()));
    /** Where the row is on screen right now, also halfway through an animation. */
    const current = () => parseFloat(getComputedStyle(content).translate) || 0;

    const settle = (to: number, velocity = 0) => {
      const from = current();
      rest = to;
      stop();
      place(to);
      button.tabIndex = to ? 0 : -1;
      button.style.pointerEvents = to ? 'auto' : 'none';
      if (from === to || prefersStill()) return;
      const frames = settleFrames(from, to, velocity);
      const timing = { duration: framesDuration(frames), easing: 'linear' };
      content.animate(frames.map(rowStyle), timing);
      button.animate(frames.map(binStyle), timing);
    };
    close.current = () => {
      if (performance.now() - swipedAt < 350) return true;
      if (!rest) return false;
      settle(0);
      return true;
    };

    const onStart = (event: TouchEvent) => {
      drag = null;
      if (deleting.current || event.touches.length !== 1 || button.contains(event.target as Node)) return;
      const touch = event.touches[0];
      drag = { startX: touch.clientX, startY: touch.clientY, base: 0, x: 0, lastX: touch.clientX, time: event.timeStamp, velocity: 0, mine: false };
    };

    const onMove = (event: TouchEvent) => {
      if (!drag) return;
      const touch = event.touches[0];
      const dx = touch.clientX - drag.startX;
      if (!drag.mine) {
        const dy = touch.clientY - drag.startY;
        if (Math.hypot(dx, dy) < LOCK_PX) return;
        // A scroll, or a swipe left on a closed row, which belongs to the tabs.
        if (Math.abs(dx) <= Math.abs(dy) || (dx < 0 && !rest)) { drag = null; return; }
        // Catch the row where it is, and count from here so it doesn't jump by the distance it took to decide.
        drag.mine = true;
        drag.base = current();
        drag.startX = touch.clientX;
        stop();
        place(drag.base);
        drag.x = drag.base;
      }
      event.stopPropagation();
      if (event.cancelable) event.preventDefault();
      const elapsed = event.timeStamp - drag.time;
      if (elapsed > 0) drag.velocity = 0.6 * ((touch.clientX - drag.lastX) / elapsed) + 0.4 * drag.velocity;
      drag.lastX = touch.clientX;
      drag.time = event.timeStamp;
      const x = rowOffset(drag.base + touch.clientX - drag.startX);
      if ((x > ROW_OPEN_PX / 2) !== (drag.x > ROW_OPEN_PX / 2)) selectionTick();
      drag.x = x;
      place(x);
    };

    const onEnd = (event: TouchEvent) => {
      const ended = drag;
      drag = null;
      if (!ended?.mine) return;
      swipedAt = performance.now();
      // A finger that stopped before lifting isn't flicking.
      const velocity = event.timeStamp - ended.time > 100 ? 0 : Math.max(-2, Math.min(2, ended.velocity));
      settle(event.type !== 'touchcancel' && rowEndsOpen(ended.x, velocity) ? ROW_OPEN_PX : 0, velocity);
    };

    const onOutside = (event: Event) => { if (rest && !deleting.current && !root.contains(event.target as Node)) settle(0); };
    const onScroll = () => { if (rest && !drag && !deleting.current) settle(0); };

    root.addEventListener('touchstart', onStart, { passive: true });
    // Not passive, so a swipe on the row can stop the page scrolling.
    root.addEventListener('touchmove', onMove, { passive: false });
    root.addEventListener('touchend', onEnd, { passive: true });
    root.addEventListener('touchcancel', onEnd, { passive: true });
    document.addEventListener('touchstart', onOutside, { passive: true, capture: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      root.removeEventListener('touchstart', onStart);
      root.removeEventListener('touchmove', onMove);
      root.removeEventListener('touchend', onEnd);
      root.removeEventListener('touchcancel', onEnd);
      document.removeEventListener('touchstart', onOutside, { capture: true });
      window.removeEventListener('scroll', onScroll);
      // The page may be kept alive out of sight; it comes back with the row closed.
      if (!deleting.current) { stop(); place(0); button.tabIndex = -1; button.style.pointerEvents = 'none'; }
    };
  }, []);

  function remove() {
    if (deleting.current) return;
    deleting.current = true;
    const root = wrapper.current!;
    if (prefersStill()) return onDelete();
    const group = root.closest<HTMLElement>('[data-swipe-group]');
    const box = group?.querySelectorAll('[data-swipe-row]').length === 1 ? group : root;
    const away = { duration: LEAVE_MS, easing: 'cubic-bezier(.4,0,.7,.2)', fill: 'forwards' } as const;
    row.current!.animate([{ translate: `${root.offsetWidth}px 0`, opacity: 0 }], away);
    bin.current!.animate([{ scale: 0.6, opacity: 0 }], away);
    const { marginBottom } = getComputedStyle(box);
    box.animate([{ height: `${box.offsetHeight}px`, marginBottom }, { height: '0px', marginBottom: '0px' }], { duration: COLLAPSE_MS, delay: LEAVE_MS * 0.6, easing: EASING, fill: 'forwards' });
    // On a timer rather than the animation's end, which never comes if the app is put away meanwhile.
    setTimeout(onDelete, LEAVE_MS * 0.6 + COLLAPSE_MS);
  }

  return (
    <div ref={wrapper} data-swipe-row className="relative -mx-2 touch-pan-y overflow-hidden px-2">
      <button ref={bin} type="button" onClick={remove} tabIndex={-1} aria-label={`Delete ${label}`} style={{ ...binStyle(0), pointerEvents: 'none', width: ROW_OPEN_PX - 16 }}
        className="absolute inset-y-1 left-2 flex items-center justify-center rounded-xl bg-expense text-white active:brightness-90">
        <Trash2 size={18} aria-hidden />
      </button>
      <div ref={row} onClickCapture={event => { if (close.current()) { event.preventDefault(); event.stopPropagation(); } }}>
        {children}
      </div>
    </div>
  );
}
