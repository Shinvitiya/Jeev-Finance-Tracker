'use client';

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
const ICON = 52;
/** The radius of its notched edge, just inside the pictures. */
const EDGE = RADIUS - 42;
/** Where the picked entry sits, from the top of the screen. Well above a thumb coming up from the add button. */
export const DIAL_TOP = 0.4;
/** Entries further round than this are out of sight. */
const VISIBLE = 4;

const TURN = 'duration-200 ease-[cubic-bezier(.2,.8,.2,1)]';

/**
 * A wheel at the right edge with the templates around its rim. The one at the marker is picked: it's shown large, with what
 * it logs. `position` is where the wheel has turned to, counted in entries.
 */
export function TemplateDial({ entries, position, picked, onPick }: { entries: DialEntry[]; position: number; picked: number | null; onPick?: (index: number) => void }) {
  const top = `${DIAL_TOP * 100}%`;
  return (
    <div className="absolute inset-0 animate-[dial-in_.34s_cubic-bezier(.2,.8,.2,1)]" style={{ transformOrigin: `calc(100% - ${RIM_FROM_RIGHT - RADIUS}px) ${top}` }}>
      {/* The wheel's edge: notches that turn with it. */}
      <span
        aria-hidden
        className={`absolute rounded-full transition-[rotate] ${TURN}`}
        style={{
          width: 2 * EDGE, height: 2 * EDGE, right: RIM_FROM_RIGHT - RADIUS - EDGE, top, marginTop: -EDGE,
          rotate: `${position * ENTRY_DEG}deg`,
          background: `repeating-conic-gradient(var(--color-subtle) 0 .35deg, transparent .35deg ${ENTRY_DEG / 4}deg)`,
          mask: 'radial-gradient(closest-side, transparent calc(100% - 9px), #000 calc(100% - 8px))',
        }}
      />
      {entries.map((entry, index) => {
        const offset = index - position;
        const on = index === picked;
        const away = Math.abs(offset);
        if (away > VISIBLE + 1) return null;
        return (
          <button
            key={entry.id}
            type="button"
            tabIndex={onPick ? 0 : -1}
            onClick={() => onPick?.(index)}
            className={`absolute left-4 flex items-center justify-end gap-3.5 text-right transition-[rotate,opacity] ${TURN} ${onPick ? '' : 'pointer-events-none'}`}
            style={{
              right: RIM_FROM_RIGHT - ICON / 2, top, height: ICON, marginTop: -ICON / 2,
              transformOrigin: `calc(100% + ${RADIUS - ICON / 2}px) 50%`,
              rotate: `${-offset * ENTRY_DEG}deg`,
              opacity: away > VISIBLE ? 0 : on ? 1 : Math.max(0.15, 0.75 - away * 0.18),
            }}
          >
            <span className={`min-w-0 origin-right transition-[scale] ${TURN} ${on ? 'scale-100' : 'scale-75'}`}>
              <span className="block truncate text-[20px] font-medium leading-6 text-ink">{entry.name}</span>
              <span className="block truncate text-[13px] leading-5 text-muted">
                {entry.amount ? <span className="font-mono tabular-nums text-ink">{entry.amount}</span> : null}
                {on || !entry.amount ? <>{entry.amount && entry.summary ? ' · ' : null}{entry.summary}</> : null}
              </span>
            </span>
            <span className={`flex shrink-0 rounded-[15px] transition-[scale,box-shadow] ${TURN} ${on ? 'scale-100 shadow-[0_0_0_2px_var(--color-background),0_0_0_4px_var(--color-ink)]' : 'scale-75'}`}>
              <CategoryIcon category={entry.category} size={ICON} />
            </span>
          </button>
        );
      })}
    </div>
  );
}
