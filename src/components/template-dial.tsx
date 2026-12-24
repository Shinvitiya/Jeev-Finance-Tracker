'use client';

import { useLayoutEffect, useRef, type RefObject } from 'react';
import { dialFollow, type DialMotion, type DialTarget } from '@/core/template-dial';
import type { CategoryRow } from '@/core/types';
import { CategoryIcon } from './category-icon';

export interface DialEntry {
  id: string;
  name: string;
  /** What it logs, in one line. */
  summary: string;
  /** Its total, already formatted. */
  amount: string | null;
  category?: CategoryRow;
}

/** The wheel: its size, how far apart entries are around it, and how far its nearest point is from the right edge. */
const RADIUS = 320;
const ENTRY_DEG = 13;
const RIM_FROM_RIGHT = 76;
/** The distance between two entries along the rim, in px: how far a finger dragging the dial itself turns it by one. */
export const DIAL_ENTRY_PX = (RADIUS * ENTRY_DEG * Math.PI) / 180;
const ICON = 52;
/** The radius of its notched edge, just inside the pictures. */
const EDGE = RADIUS - 42;
/** Where the picked entry sits, from the top of the screen. Well above a thumb coming up from the add button. */
export const DIAL_TOP = 0.4;
/** Entries further round than this are out of sight. */
const VISIBLE = 4;

/**
 * A wheel at the right edge with the templates around its rim. The one at the marker is picked: it's shown large, with what
 * it logs. The wheel keeps gliding towards `target`, counted in entries.
 *
 * The turning is drawn straight to the elements each frame, not through React or CSS transitions: a transition starts over
 * with every movement of the finger, which stutters. Only transforms and opacity change, so nothing is laid out again.
 */
export function TemplateDial({ entries, target, picked, onPick }: { entries: DialEntry[]; target: RefObject<DialTarget>; picked: number | null; onPick?: (index: number) => void }) {
  const top = `${DIAL_TOP * 100}%`;
  const center = `calc(100% - ${RIM_FROM_RIGHT - RADIUS}px) ${top}`;
  const wheel = useRef<HTMLDivElement>(null);
  const faces = useRef<(HTMLSpanElement | null)[]>([]);

  useLayoutEffect(() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let motion: DialMotion = { position: target.current.position, velocity: 0 };
    let drawn: number | null = null;
    let last = performance.now();
    let frame = 0;
    const draw = (now: number) => {
      // After a pause in drawing, carry on from where it was rather than leaping.
      motion = still ? { position: target.current.position, velocity: 0 } : dialFollow(motion, target.current, Math.min(Math.max(now - last, 0), 50));
      const { position } = motion;
      last = now;
      if (position !== drawn && wheel.current) {
        drawn = position;
        wheel.current.style.transform = `rotate(${(position * ENTRY_DEG).toFixed(3)}deg)`;
        faces.current.forEach((face, index) => {
          if (!face) return;
          const away = Math.abs(index - position);
          const near = Math.max(0, 1 - away);
          face.style.visibility = away > VISIBLE ? 'hidden' : 'visible';
          face.style.opacity = Math.min(1, Math.max(0, (VISIBLE - away) * 0.14) + 0.55 * near).toFixed(3);
          face.style.transform = `scale(${(0.75 + 0.25 * near * near * (3 - 2 * near)).toFixed(4)})`;
        });
      }
      frame = requestAnimationFrame(draw);
    };
    draw(last);
    return () => cancelAnimationFrame(frame);
  }, [target]);

  return (
    <div className="absolute inset-0 animate-[dial-in_.34s_cubic-bezier(.2,.8,.2,1)]" style={{ transformOrigin: center }}>
      <div ref={wheel} className="absolute inset-0 will-change-transform" style={{ transformOrigin: center }}>
        {/* The wheel's edge, notched like a dial's. */}
        <span
          aria-hidden
          className="absolute rounded-full"
          style={{
            width: 2 * EDGE, height: 2 * EDGE, right: RIM_FROM_RIGHT - RADIUS - EDGE, top, marginTop: -EDGE,
            background: `repeating-conic-gradient(var(--color-subtle) 0 .35deg, transparent .35deg ${ENTRY_DEG / 4}deg)`,
            mask: 'radial-gradient(closest-side, transparent calc(100% - 9px), #000 calc(100% - 8px))',
          }}
        />
        {entries.map((entry, index) => {
          const on = index === picked;
          return (
            <button
              key={entry.id}
              type="button"
              tabIndex={onPick ? 0 : -1}
              onClick={() => onPick?.(index)}
              className={`absolute left-4 ${onPick ? '' : 'pointer-events-none'}`}
              style={{
                right: RIM_FROM_RIGHT - ICON / 2, top, height: ICON, marginTop: -ICON / 2,
                transformOrigin: `calc(100% + ${RADIUS - ICON / 2}px) 50%`, transform: `rotate(${-index * ENTRY_DEG}deg)`,
              }}
            >
              <span
                ref={element => { faces.current[index] = element; }}
                className="flex h-full items-center justify-end gap-3.5 text-right will-change-[transform,opacity]"
                style={{ transformOrigin: `calc(100% - ${ICON / 2}px) 50%` }}
              >
                <span className="min-w-0">
                  <span className="block truncate text-[20px] font-medium leading-6 text-ink">{entry.name}</span>
                  <span className="flex justify-end text-[13px] leading-5">
                    <span className={`min-w-0 truncate text-muted transition-opacity duration-200 ${on || !entry.amount ? '' : 'opacity-0'}`}>{entry.summary}</span>
                    {entry.amount ? <span className="ml-2 shrink-0 font-mono tabular-nums text-ink">{entry.amount}</span> : null}
                  </span>
                </span>
                <span className="relative flex shrink-0">
                  <CategoryIcon category={entry.category} size={ICON} />
                  <span aria-hidden className={`absolute -inset-1 rounded-[19px] border-2 border-ink transition-opacity duration-150 ${on ? '' : 'opacity-0'}`} />
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
