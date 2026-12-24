'use client';

import { useEffect, useRef } from 'react';
import { sheetShouldClose } from '@/core/sheet';
import { claimPull, visibleMain } from './page-main';
import { endPageMotion } from './page-motion';

const SPRING_MS = 320;
const EASING = 'cubic-bezier(.2,.8,.2,1)';
/** The page follows the finger at this share of its movement, so it feels held back, like pulling something that's attached. */
const RESISTANCE = 0.7;
/** Closes on the same rule as a sheet (see `sheetShouldClose`), measured against this share of the screen height. */
const CLOSE_HEIGHT = 0.6;

/**
 * Swipe down to dismiss a view that lives inside the page, like the details of a Wallet card. The page moves with the
 * finger while the page is scrolled to the top; on release it closes (`dismiss`) if the drag was long enough or a quick
 * flick, and otherwise springs back. When it closes, the page glides from where it was let go to its place while the
 * view collapses, so it reads as the card being pulled back into the stack. Does nothing while `enabled` is false.
 */
export function useSwipeDownDismiss(enabled: boolean, dismiss: () => void) {
  const dismissRef = useRef(dismiss);
  useEffect(() => {
    dismissRef.current = dismiss;
  });

  useEffect(() => {
    if (!enabled) return;
    const letGo = claimPull();
    let drag: { main: HTMLElement; startX: number; startY: number; y: number; time: number; velocity: number; active: boolean | null } | null = null;

    const onStart = (event: TouchEvent) => {
      drag = null;
      if (event.touches.length !== 1 || window.scrollY > 0) return;
      const main = visibleMain();
      if (!main) return;
      const touch = event.touches[0];
      drag = { main, startX: touch.clientX, startY: touch.clientY, y: touch.clientY, time: event.timeStamp, velocity: 0, active: null };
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
        endPageMotion();
        drag.main.getAnimations().forEach(animation => animation.cancel());
      }
      if (event.cancelable) event.preventDefault();
      const elapsed = event.timeStamp - drag.time;
      if (elapsed > 0) drag.velocity = (touch.clientY - drag.y) / elapsed;
      drag.y = touch.clientY;
      drag.time = event.timeStamp;
      drag.main.style.translate = `0 ${Math.max(0, dy) * RESISTANCE}px`;
    };

    const onEnd = (event: TouchEvent) => {
      const current = drag;
      drag = null;
      if (!current?.active) return;
      const { main } = current;
      const from = main.style.translate || '0 0';
      // A finger that stopped before lifting isn't flicking.
      const velocity = event.timeStamp - current.time > 100 ? 0 : current.velocity;
      const close = sheetShouldClose({ offset: current.y - current.startY, velocity, height: window.innerHeight * CLOSE_HEIGHT });
      main.style.translate = '';
      main.animate([{ translate: from }, { translate: '0 0' }], { duration: SPRING_MS, easing: EASING });
      if (close) dismissRef.current();
    };

    document.addEventListener('touchstart', onStart, { passive: true });
    // Not passive, so the swipe can stop the page from scrolling or bouncing.
    document.addEventListener('touchmove', onMove, { passive: false });
    document.addEventListener('touchend', onEnd, { passive: true });
    document.addEventListener('touchcancel', onEnd, { passive: true });
    return () => {
      letGo();
      document.removeEventListener('touchstart', onStart);
      document.removeEventListener('touchmove', onMove);
      document.removeEventListener('touchend', onEnd);
      document.removeEventListener('touchcancel', onEnd);
    };
  }, [enabled]);
}
