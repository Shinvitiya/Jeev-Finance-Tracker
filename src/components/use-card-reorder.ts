'use client';

import { useEffect, useRef, useState } from 'react';
import { selectionTick } from './haptics';

/** How long a card must be held still before it lifts, like iOS's long press. */
const HOLD_MS = 420;
/** Moving further than this (px) before the hold finishes means the finger is scrolling, not holding. */
const SLOP_PX = 8;

export interface CardDrag {
  id: string;
  from: number;
  /** The slot the card would land in if dropped now. */
  to: number;
  /** How far the finger has moved down (positive) or up since the card lifted, in px. */
  dy: number;
}

/**
 * Long-press a stacked card, then drag it up or down to move it in the stack. `slotPx` is called when a card is pressed,
 * to get how far apart the slots are on screen. The other cards shift aside as the dragged one passes them (see
 * `shiftedSlot`), and `onDrop(from, to)` runs on release. The click the release would produce is swallowed by `takeClick`.
 */
export function useCardReorder({ count, enabled, slotPx, onDrop }: { count: number; enabled: boolean; slotPx: (card: HTMLElement) => number; onDrop: (from: number, to: number) => void }) {
  const [drag, setDrag] = useState<CardDrag | null>(null);
  const press = useRef<{ pointerId: number; y: number; step: number; timer?: ReturnType<typeof setTimeout> } | null>(null);
  const dragRef = useRef<CardDrag | null>(null);
  const swallow = useRef(false);

  function setBoth(next: CardDrag | null) {
    dragRef.current = next;
    setDrag(next);
  }

  // Once a card is lifted the page must not scroll under the finger. Added only then, and not passive so it can stop it.
  const lifted = drag != null;
  useEffect(() => {
    if (!lifted) return;
    const stop = (event: TouchEvent) => { if (event.cancelable) event.preventDefault(); };
    document.addEventListener('touchmove', stop, { passive: false });
    return () => document.removeEventListener('touchmove', stop);
  }, [lifted]);

  function clear() {
    if (press.current?.timer) clearTimeout(press.current.timer);
    press.current = null;
  }

  function bind(id: string, index: number) {
    return {
      onPointerDown(event: React.PointerEvent<HTMLElement>) {
        if (!enabled || count < 2 || (event.pointerType === 'mouse' && event.button !== 0)) return;
        const card = event.currentTarget;
        const pointerId = event.pointerId;
        clear();
        press.current = {
          pointerId, y: event.clientY, step: slotPx(card),
          timer: setTimeout(() => {
            if (!press.current) return;
            try { card.setPointerCapture(pointerId); } catch { /* the drag still follows the finger over the card */ }
            selectionTick();
            setBoth({ id, from: index, to: index, dy: 0 });
          }, HOLD_MS),
        };
      },
      onPointerMove(event: React.PointerEvent<HTMLElement>) {
        const current = press.current;
        if (!current || current.pointerId !== event.pointerId) return;
        const dy = event.clientY - current.y;
        const active = dragRef.current;
        if (!active) {
          if (Math.abs(dy) > SLOP_PX) clear();
          return;
        }
        const to = Math.min(count - 1, Math.max(0, Math.round(active.from + dy / current.step)));
        if (to !== active.to) selectionTick();
        setBoth({ ...active, dy, to });
      },
      onPointerUp(event: React.PointerEvent<HTMLElement>) {
        if (press.current?.pointerId !== event.pointerId) return;
        const active = dragRef.current;
        clear();
        if (!active) return;
        swallow.current = true;
        setTimeout(() => { swallow.current = false; }, 50);
        setBoth(null);
        if (active.to !== active.from) onDrop(active.from, active.to);
      },
      onPointerCancel(event: React.PointerEvent<HTMLElement>) {
        if (press.current?.pointerId !== event.pointerId) return;
        clear();
        setBoth(null);
      },
      onContextMenu(event: React.MouseEvent) {
        if (enabled && count > 1) event.preventDefault();
      },
    };
  }

  /** True once after a drag ends, for the click handler to ignore the tap the release would otherwise make. */
  function takeClick(): boolean {
    const was = swallow.current;
    swallow.current = false;
    return was;
  }

  return { drag, bind, takeClick };
}

/** The slot a card that isn't being dragged sits in: one place aside when the dragged card has passed it. */
export function shiftedSlot(index: number, drag: CardDrag | null): number {
  if (!drag) return index;
  if (drag.from < index && drag.to >= index) return index - 1;
  if (drag.from > index && drag.to <= index) return index + 1;
  return index;
}
