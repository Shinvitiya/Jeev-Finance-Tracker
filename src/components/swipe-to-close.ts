'use client';

import { useEffect, useRef } from 'react';
import { sheetShouldClose } from '@/core/sheet';
import { claimPull, visibleMain } from './page-main';
import { hidePreview, placePreview, previewShade, showPreview } from './page-preview';
import { endPageMotion } from './page-motion';
import { pagesAlreadyMoved, previousPage, scrollOf } from './tab-history';

/** The keyboard goes away once a drag has clearly become a swipe down, not at the first pixel of a tap. */
const BLUR_AFTER_PX = 10;
/** How dark the page under the sheet starts, fading as the sheet moves down, as on iOS. */
const UNDER_DIM = 0.45;
const SPRING_MS = 350;

/** While it moves, the sheet gets a background and rounded top so it reads as a card over the page under it. */
function styleAsSheet(main: HTMLElement, on: boolean) {
  if (on) {
    main.style.background = 'var(--color-background)';
    main.style.borderRadius = '16px 16px 0 0';
    main.style.boxShadow = '0 -8px 30px rgb(0 0 0 / 0.5)';
  } else {
    for (const property of ['background', 'border-radius', 'box-shadow']) main.style.removeProperty(property);
  }
}

/** Whether a touch starts inside something that scrolls on its own and isn't at its top, like a long note. */
function inScrolledArea(element: Element | null): boolean {
  for (let node = element; node && node !== document.body; node = node.parentElement) {
    const overflow = getComputedStyle(node).overflowY;
    if ((overflow === 'auto' || overflow === 'scroll') && node.scrollTop > 0) return true;
  }
  return false;
}

/**
 * Swipe down to close a full-screen sheet (the page's <main>), like an iOS sheet. When the page is scrolled to the top,
 * a drag that starts downward moves the sheet with the finger instead of scrolling; otherwise touches scroll as usual.
 * The page it was opened from shows underneath as it moves, dimmed at first and brightening as the sheet goes.
 * On release it closes if it would coast past halfway down (see `sheetShouldClose`), sliding away before `close` runs,
 * and otherwise springs back.
 */
export function useSwipeToClose(close: () => void) {
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });

  useEffect(() => {
    let drag: {
      main: HTMLElement;
      startX: number;
      startY: number;
      y: number;
      time: number;
      velocity: number;
      active: boolean | null;
      blurred: boolean;
    } | null = null;
    /** Removing the page under the sheet once it has sprung back, called off if a new drag needs it first. */
    let hiding: ReturnType<typeof setTimeout> | undefined;
    const letGo = claimPull();

    const onStart = (event: TouchEvent) => {
      drag = null;
      if (event.touches.length !== 1 || window.scrollY > 0) return;
      const target = event.target instanceof Element ? event.target : null;
      const main = visibleMain();
      if (!main || target?.closest('[data-overlay], [role="dialog"]') || inScrolledArea(target)) return;
      const touch = event.touches[0];
      drag = { main, startX: touch.clientX, startY: touch.clientY, y: touch.clientY, time: event.timeStamp, velocity: 0, active: null, blurred: false };
    };

    const onMove = (event: TouchEvent) => {
      if (!drag) return;
      const touch = event.touches[0];
      const dy = touch.clientY - drag.startY;
      if (drag.active === null) {
        const dx = touch.clientX - drag.startX;
        if (!dx && !dy) return;
        // Decided on the first movement, while the page can still be kept from scrolling: down, and more down than across.
        drag.active = dy > 0 && dy >= Math.abs(dx);
        if (!drag.active) {
          drag = null;
          return;
        }
        clearTimeout(hiding);
        endPageMotion();
        drag.main.getAnimations().forEach(animation => animation.cancel());
        styleAsSheet(drag.main, true);
        // Draw the page the sheet was opened from underneath, where it will be once the sheet has gone.
        const under = previousPage();
        if (under && showPreview(under)) placePreview({ x: 0, scrollY: scrollOf(under), dim: UNDER_DIM });
      }
      if (event.cancelable) event.preventDefault();
      if (!drag.blurred && dy > BLUR_AFTER_PX) {
        drag.blurred = true;
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      }
      const elapsed = event.timeStamp - drag.time;
      if (elapsed > 0) drag.velocity = (touch.clientY - drag.y) / elapsed;
      drag.y = touch.clientY;
      drag.time = event.timeStamp;
      drag.main.style.translate = `0 ${Math.max(0, dy)}px`;
      placePreview({ dim: UNDER_DIM * (1 - Math.min(1, Math.max(0, dy) / window.innerHeight)) });
    };

    const onEnd = (event: TouchEvent) => {
      const current = drag;
      drag = null;
      if (!current?.active) return;
      const { main } = current;
      const moved = main.style.translate || '0 0';
      const height = window.innerHeight;
      // A finger that stopped before lifting isn't flicking.
      const velocity = event.timeStamp - current.time > 100 ? 0 : current.velocity;
      const shade = previewShade();
      const dimFrom = shade?.style.opacity || '0';
      if (!sheetShouldClose({ offset: current.y - current.startY, velocity, height })) {
        const timing = { duration: SPRING_MS, easing: 'cubic-bezier(.2,.8,.2,1)' };
        main.style.translate = '';
        main.animate([{ translate: moved }, { translate: '0 0' }], timing);
        placePreview({ dim: UNDER_DIM });
        shade?.animate([{ opacity: dimFrom }, { opacity: String(UNDER_DIM) }], timing);
        hiding = setTimeout(() => {
          hidePreview();
          styleAsSheet(main, false);
        }, SPRING_MS);
        return;
      }
      const timing = { duration: 250, easing: 'cubic-bezier(.2,.6,.4,1)' };
      main.style.translate = `0 ${height}px`;
      main.animate([{ translate: moved }, { translate: `0 ${height}px` }], timing);
      placePreview({ dim: 0 });
      shade?.animate([{ opacity: dimFrom }, { opacity: '0' }], timing);
      // On a timer rather than the animation's end, which never comes if the app is put away mid-swipe.
      setTimeout(() => { pagesAlreadyMoved(); closeRef.current(); }, 250);
    };

    document.addEventListener('touchstart', onStart, { passive: true });
    // Not passive, so the swipe can stop the page from scrolling or bouncing.
    document.addEventListener('touchmove', onMove, { passive: false });
    document.addEventListener('touchend', onEnd, { passive: true });
    document.addEventListener('touchcancel', onEnd, { passive: true });
    return () => {
      letGo();
      clearTimeout(hiding);
      document.removeEventListener('touchstart', onStart);
      document.removeEventListener('touchmove', onMove);
      document.removeEventListener('touchend', onEnd);
      document.removeEventListener('touchcancel', onEnd);
    };
  }, []);
}
