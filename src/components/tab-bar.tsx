'use client';

import { ChartColumn, ChartPie, House, Plus, ReceiptText, Settings, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { tabIndexOf } from '@/core/tabs';
import { selectionTick, switchControlTap, usesNativeSwitch } from './haptics';
import { useGoToTab } from './tab-history';
import { TAB_SWIPE_EVENT, TAB_SWIPE_SETTLE_MS, type TabSwipeDetail } from './tab-swipe';

const TABS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: '/', label: 'Home', icon: House },
  { href: '/activity', label: 'Activity', icon: ReceiptText },
  { href: '/budgets', label: 'Budgets', icon: ChartPie },
  { href: '/insights', label: 'Insights', icon: ChartColumn },
  { href: '/settings', label: 'Settings', icon: Settings },
];

/** Each tab is 48px wide with 2px between tabs, so the indicator moves 50px per tab. Keep in sync with `w-12 gap-0.5`. */
const TAB_STEP = 50;


/** Floating capsule of icon-only tabs, with the primary "add" action as a separate round button. */
export function TabBar() {
  const pathname = usePathname();
  // Full-screen forms get the whole viewport; they have their own close button.
  if (pathname.startsWith('/transaction') || pathname.startsWith('/budgets/')) return null;
  // The same for the owed and recurring forms (the lists themselves keep the bar).
  if (/^\/(owed|to-pay|recurring)\/./.test(pathname)) return null;
  // The sign-in screen is shown to people who aren't in the app yet.
  if (pathname === '/sign-in') return null;
  return (
    <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-20 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div className="mx-auto flex max-w-md items-center justify-center gap-2.5 px-5">
        <Tabs active={tabIndexOf(pathname)} />
        <Link
          href="/transaction/new"
          aria-label="Add transaction"
          className="pointer-events-auto flex size-12 items-center justify-center rounded-full border border-line bg-surface/90 text-ink shadow-[0_8px_30px_rgba(0,0,0,.5)] backdrop-blur-xl transition-transform active:scale-95"
        >
          <Plus size={20} />
        </Link>
      </div>
    </nav>
  );
}

/*
 * iPhone haptics for the tab bar. The only haptic a web page can play on iOS is the tick of a switch
 * (<input type="checkbox" switch>), so each tab is covered by an invisible one. Toggling it changes nothing else.
 *
 * - A tap toggles it: one tick. (The `vibration` library's own tap catcher is small and placed as the finger lifts, and
 *   iOS shifts where a tap lands when other buttons are close by, so taps on the middle tabs missed it.)
 * - While a finger slides, iOS ticks each time it drags a switch's thumb past the middle. The switch the touch started on
 *   is stretched wide under the finger, and each time the finger reaches another tab it's shifted so the finger's next
 *   movement crosses the middle: one tick per tab. The same technique as the library's `hapticDrag`.
 */

/** Width of the switch while sliding, in px. Wide enough that no slide reaches its ends. */
const SWITCH_WIDTH = 4000;
/** Where the finger sits in the switch while sliding: a quarter or three quarters of the way in. */
const SWITCH_SIDES = [SWITCH_WIDTH / 4, (SWITCH_WIDTH * 3) / 4];
/** iOS starts following a switch's thumb 200ms after the touch starts; ticks before then can't play. */
const SWITCH_HOLD_MS = 250;

/** Pending hand-backs of a switch to its tab, so a new slide on the same tab can cancel the last one's. */
const restoreTimers = new WeakMap<HTMLInputElement, ReturnType<typeof setTimeout>>();
/** The most ticks owed to a fast slide at once; more than this would play long after the finger has gone past. */
const MAX_OWED_TICKS = 3;
/** A finger that has paused this long (ms) no longer owes ticks for tabs it crossed before. */
const OWED_STALE_MS = 150;

/** Stretches the switch under the finger at `clientX`, with the finger on the given side of its middle. */
function placeSwitch(toggle: HTMLInputElement, clientX: number, side: 0 | 1) {
  // A slide that follows closely on the last one's heels: its hand-back must not run in the middle of this one.
  clearTimeout(restoreTimers.get(toggle));
  const anchor = toggle.parentElement!;
  const box = anchor.getBoundingClientRect();
  // The tab shrinks a little while pressed; positions inside it are in its unscaled size.
  const scale = box.width / anchor.offsetWidth || 1;
  const left = (clientX - box.left) / scale - SWITCH_SIDES[side];
  toggle.style.cssText = `inset:auto;left:${left}px;top:0;width:${SWITCH_WIDTH}px;height:8px;pointer-events:none`;
  // iOS reads the switch's layout when it handles the touch, straight after this.
  void toggle.offsetWidth;
}

/**
 * Puts the switch back over its tab. Unrendered first, before iOS handles the finger lifting, so a slide doesn't end in a
 * click or a toggle (and a second tick); it stays that way until iOS's hold timer for the touch has passed.
 */
function restoreSwitch(toggle: HTMLInputElement, startedAt: number) {
  toggle.style.cssText = 'display:none';
  void toggle.offsetWidth;
  clearTimeout(restoreTimers.get(toggle));
  restoreTimers.set(toggle, setTimeout(() => toggle.removeAttribute('style'), Math.max(0, startedAt + SWITCH_HOLD_MS + 50 - performance.now())));
}

/** How far a finger must slide sideways before a press becomes a drag across the tabs. */
const DRAG_START_PX = 8;
/** Lifting the finger this far above the bar cancels the drag, like sliding off a control on iOS. */
const DRAG_CANCEL_PX = 56;
/** Bar border (1px) plus padding (4px): where the first tab starts inside the bar. */
const TABS_INSET = 5;

interface Drag {
  /** Indicator offset following the finger, in px from the first tab. */
  x: number;
  /** The tab under the finger. */
  hover: number;
  /** The finger has moved up off the bar, so letting go will stay on the current page. */
  cancelled: boolean;
}

/**
 * The tab icons over one glass indicator that glides to the active tab. While it travels it stretches sideways, more the
 * further it goes, then settles with a little spring. On pages outside the tabs (like the wallet) it fades out in place.
 *
 * Tap a tab to open it, or press anywhere on the bar and slide: the glass lifts and follows the finger, and the page under
 * it opens when the finger lifts. Like iOS controls, it acts on release, with no hold needed, and sliding up off the bar
 * cancels.
 */
function Tabs({ active }: { active: number }) {
  const router = useRouter();
  const goToTab = useGoToTab();
  const list = useRef<HTMLUListElement>(null);
  const indicator = useRef<HTMLSpanElement>(null);

  // A tab just tapped or dragged to, kept until the route catches up so the indicator doesn't flick back to the old tab.
  const [pending, setPending] = useState<{ to: number; from: number } | null>(null);
  if (pending && active !== pending.from) setPending(null);
  // Where the indicator rests: the active tab, or the last one while no tab is active, so it fades rather than jumps.
  const [position, setPosition] = useState(Math.max(active, 0));
  const settled = pending ? pending.to : active >= 0 ? active : position;
  if (settled !== position) setPosition(settled);

  const [drag, setDrag] = useState<Drag | null>(null);
  const following = drag != null && !drag.cancelled;
  const gesture = useRef<{
    pointerId: number;
    touch: boolean;
    startX: number;
    startedAt: number;
    dragging: boolean;
    hover: number;
    /** The switch of the tab the touch started on, which iOS follows for the whole touch. */
    toggle: HTMLInputElement | null;
    /** Which side of that switch's middle the finger is on (see `placeSwitch`). */
    side: 0 | 1;
    /** Ticks for tabs crossed that haven't played yet: a fast slide can cross several in one movement. */
    owed: number;
    lastMove: number;
  } | null>(null);
  const switches = useRef<(HTMLInputElement | null)[]>([]);
  const swallowClick = useRef(false);
  const skipStretch = useRef(false);

  // A page swipe in progress: the glass sits between tabs as far as the pages have moved, then glides to where they land.
  const [swipe, setSwipe] = useState<{ position: number; settling: boolean; commit: boolean } | null>(null);
  useEffect(() => {
    let clear: ReturnType<typeof setTimeout> | undefined;
    const onSwipe = (event: Event) => {
      const { position, phase, commit = false } = (event as CustomEvent<TabSwipeDetail>).detail;
      clearTimeout(clear);
      const clamped = Math.min(Math.max(position, 0), TABS.length - 1);
      setSwipe({ position: clamped, settling: phase === 'settle', commit });
      if (phase === 'settle' && !commit) clear = setTimeout(() => setSwipe(null), TAB_SWIPE_SETTLE_MS + 40);
    };
    window.addEventListener(TAB_SWIPE_EVENT, onSwipe);
    return () => { clearTimeout(clear); window.removeEventListener(TAB_SWIPE_EVENT, onSwipe); };
  }, []);
  // After a swipe lands the route catches up; the glass is already in its slot, so hand over without a second stretch.
  useEffect(() => {
    if (swipe?.commit && active === swipe.position) {
      skipStretch.current = true;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSwipe(null);
    }
  }, [active, swipe]);

  // Plain links rather than <Link>, so they aren't prefetched for us.
  useEffect(() => {
    for (const { href } of TABS) router.prefetch(href);
  }, [router]);

  const previous = useRef(position);
  useEffect(() => {
    const distance = Math.abs(position - previous.current);
    previous.current = position;
    // After a drag the glass is already under the finger; it just settles into the slot.
    if (skipStretch.current) {
      skipStretch.current = false;
      return;
    }
    if (!distance || !indicator.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const stretch = 1 + Math.min(0.55, 0.22 * distance);
    indicator.current.animate(
      [
        { scale: '1 1' },
        // Squashes a little as it stretches, like a droplet, keeping roughly the same volume.
        { scale: `${stretch} ${1 - (stretch - 1) * 0.35}`, offset: 0.35 },
        { scale: '0.97 1.03', offset: 0.72 },
        { scale: '1 1' },
      ],
      { duration: 560, easing: 'ease-out' },
    );
  }, [position]);

  function measure(clientX: number, clientY: number): Drag {
    const rect = list.current!.getBoundingClientRect();
    const offset = clientX - rect.left - TABS_INSET;
    const last = TABS.length - 1;
    return {
      x: Math.min(Math.max(offset - 24, 0), last * TAB_STEP),
      hover: Math.min(Math.max(Math.floor((offset + 1) / TAB_STEP), 0), last),
      cancelled: clientY < rect.top - DRAG_CANCEL_PX,
    };
  }

  function onPointerDown(event: PointerEvent<HTMLUListElement>) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const hover = measure(event.clientX, event.clientY).hover;
    gesture.current = {
      pointerId: event.pointerId,
      touch: event.pointerType === 'touch',
      startX: event.clientX,
      startedAt: performance.now(),
      dragging: false,
      hover,
      toggle: switches.current[hover] ?? null,
      side: 0,
      owed: 0,
      lastMove: performance.now(),
    };
  }

  function onPointerMove(event: PointerEvent<HTMLUListElement>) {
    const current = gesture.current;
    if (!current || current.pointerId !== event.pointerId) return;
    if (!current.dragging) {
      if (Math.abs(event.clientX - current.startX) < DRAG_START_PX) return;
      current.dragging = true;
      // Keep receiving the mouse's moves wherever it goes (a touch already stays with the element it started on).
      // Captured only now, so a plain click still reaches its tab.
      if (!current.touch) list.current?.setPointerCapture(event.pointerId);
    }
    const next = measure(event.clientX, event.clientY);
    const nativeTicks = current.touch && current.toggle && usesNativeSwitch();
    const now = performance.now();
    if (now - current.lastMove > OWED_STALE_MS) current.owed = 0;
    current.lastMove = now;
    const tracking = now - current.startedAt >= SWITCH_HOLD_MS;
    if (!next.cancelled && next.hover !== current.hover) {
      if (!nativeTicks) selectionTick();
      // One tick for each tab crossed, even when a fast slide crosses several between two touch events.
      else if (tracking) current.owed = Math.min(MAX_OWED_TICKS, current.owed + Math.abs(next.hover - current.hover));
    }
    // Shifting the switch across the finger makes the next movement tick. Each movement carries one, so a tick owed for a
    // skipped tab plays on the movement after the one that skipped it.
    if (nativeTicks && tracking && current.owed > 0) {
      current.side = current.side ? 0 : 1;
      current.owed -= 1;
    }
    if (nativeTicks) placeSwitch(current.toggle!, event.clientX, current.side);
    current.hover = next.hover;
    setDrag(next);
  }

  function onPointerUp(event: PointerEvent<HTMLUListElement>) {
    const current = gesture.current;
    gesture.current = null;
    if (!current || current.pointerId !== event.pointerId || !current.dragging) return;
    setDrag(null);
    if (current.toggle && current.touch) restoreSwitch(current.toggle, current.startedAt);
    // The release would also fire a click on whatever is under the finger; the drag has already decided.
    swallowClick.current = true;
    setTimeout(() => { swallowClick.current = false; }, 0);
    const end = measure(event.clientX, event.clientY);
    if (end.cancelled || end.hover === active) return;
    skipStretch.current = true;
    setPending({ to: end.hover, from: active });
    goToTab(TABS[end.hover].href);
  }

  function onPointerCancel() {
    const current = gesture.current;
    gesture.current = null;
    setDrag(null);
    if (current?.dragging && current.toggle && current.touch) restoreSwitch(current.toggle, current.startedAt);
  }

  const highlighted = following ? drag.hover : swipe ? Math.round(swipe.position) : active;

  return (
    <ul
      ref={list}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onClickCapture={event => {
        if (!swallowClick.current) return;
        event.preventDefault();
        event.stopPropagation();
      }}
      className="pointer-events-auto relative flex touch-none select-none items-center gap-0.5 rounded-full border border-line bg-surface/90 p-1 shadow-[0_8px_30px_rgba(0,0,0,.5)] backdrop-blur-xl [-webkit-touch-callout:none]"
    >
      <span
        ref={indicator}
        aria-hidden
        className={`glass-pill absolute left-1 top-1 h-10 w-12 rounded-full ${following ? 'scale-[1.12] transition-[scale,opacity] duration-200 ease-out' : swipe ? (swipe.settling ? 'transition-[translate] duration-[280ms] ease-[cubic-bezier(.2,.8,.2,1)]' : 'transition-none') : 'transition-[translate,opacity,scale] duration-[560ms] ease-[cubic-bezier(.34,1.3,.64,1)]'} ${active >= 0 || following ? 'opacity-100' : 'opacity-0'}`}
        style={{ translate: `${following ? drag.x : (swipe ? swipe.position : position) * TAB_STEP}px 0` }}
      />
      {TABS.map(({ href, label, icon: Icon }, index) => {
        const isActive = index === active;
        const isHighlighted = index === highlighted;
        return (
          <li key={href} className="relative">
            <a
              href={href}
              aria-label={label}
              aria-current={isActive ? 'page' : undefined}
              draggable={false}
              // Haptics come from the tab's own switch (below), not the library's tap catcher.
              data-no-haptic
              data-vibration-ignore
              onClick={event => {
                // A tap lands on the switch, which takes the click, so the link doesn't follow itself. Anything else, like
                // Enter from a keyboard, would load the page from scratch: stop that and navigate in the app instead.
                if (!(event.target instanceof HTMLInputElement)) event.preventDefault();
                switchControlTap();
                // Move the glass on the tap rather than when the new page has loaded.
                if (index !== active) setPending({ to: index, from: active });
                goToTab(href);
              }}
              className={`relative flex h-10 w-12 items-center justify-center rounded-full transition-[color,transform] duration-300 active:scale-90 ${isHighlighted ? 'text-ink' : 'text-muted hover:text-ink'}`}
            >
              <input
                ref={toggle => {
                  switches.current[index] = toggle;
                  toggle?.setAttribute('switch', '');
                }}
                type="checkbox"
                tabIndex={-1}
                aria-hidden
                className="absolute inset-0 m-0 size-full cursor-pointer appearance-none rounded-full opacity-0 [-webkit-tap-highlight-color:transparent]"
              />
              <Icon size={19} strokeWidth={isHighlighted ? 2.2 : 1.8} />
            </a>
          </li>
        );
      })}
    </ul>
  );
}
