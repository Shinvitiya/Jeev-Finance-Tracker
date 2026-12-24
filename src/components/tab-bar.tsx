'use client';

import { ChartColumn, ChartPie, House, ReceiptText, type LucideIcon } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { Fragment, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { BAR_SLOTS, slotOfTab, tabAtSlot, tabIndexOf, TABS_BEFORE_ADD } from '@/core/tabs';
import { AddButton } from './add-button';
import { selectionTick, switchControlTap, usesNativeSwitch } from './haptics';
import { MAX_OWED_TICKS, OWED_STALE_MS, placeSwitch, restoreSwitch, SWITCH_HOLD_MS, switchClass } from './switch-haptics';
import { useGoToTab } from './tab-history';
import { TAB_SWIPE_EVENT, TAB_SWIPE_SETTLE_MS, type TabSwipeDetail } from './tab-swipe';

const TABS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: '/', label: 'Home', icon: House },
  { href: '/activity', label: 'Activity', icon: ReceiptText },
  { href: '/budgets', label: 'Budgets', icon: ChartPie },
  { href: '/insights', label: 'Insights', icon: ChartColumn },
];

/** The main pages by name on a floating capsule of glass, two on each side of the "add" action, the only solid button. Settings is behind the picture at the top of each page. The loading screen matches its size. */
export function TabBar() {
  const pathname = usePathname();
  // Full-screen forms get the whole viewport; they have their own close button.
  if (pathname.startsWith('/transaction') || pathname.startsWith('/budgets/')) return null;
  // The same for the owed, recurring and template forms (the lists themselves keep the bar).
  if (/^\/(owed|to-pay|recurring|templates)\/./.test(pathname)) return null;
  // The sign-in screen is shown to people who aren't in the app yet.
  if (pathname === '/sign-in') return null;
  return (
    <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-20 pb-[max(0.75rem,calc(env(safe-area-inset-bottom)-0.5rem))]">
      <div className="mx-auto max-w-md px-4">
        {/* The add button lies over the glass and not inside it: glass would trap the button's full-screen dial. */}
        <div className="relative">
          <Tabs active={tabIndexOf(pathname)} />
          <AddButton />
        </div>
      </div>
    </nav>
  );
}

/** How far a finger must slide sideways before a press becomes a drag across the tabs. */
const DRAG_START_PX = 8;
/** Lifting the finger this far above the bar cancels the drag, like sliding off a control on iOS. */
const DRAG_CANCEL_PX = 56;
/** The bar's padding (`p-1`), where the first tab starts. */
const TABS_INSET = 4;
interface Drag {
  /** Where the marker is while following the finger, in slots of the bar from the first. */
  position: number;
  /** The tab under the finger. */
  hover: number;
  /** The finger has moved up off the bar, so letting go will stay on the current page. */
  cancelled: boolean;
}

/**
 * The tabs over one highlight that glides to the active one. While it travels it stretches sideways like a droplet, more the
 * further it goes, then settles. On pages outside the tabs (like the wallet) it fades out in place.
 *
 * Tap a tab to open it, or press anywhere on the bar and slide: the highlight lifts and follows the finger, and the page
 * under it opens when the finger lifts. Like iOS controls, it acts on release, with no hold needed, and sliding up off the bar
 * cancels.
 */
function Tabs({ active }: { active: number }) {
  const router = useRouter();
  const goToTab = useGoToTab();
  const list = useRef<HTMLUListElement>(null);
  const marker = useRef<HTMLSpanElement>(null);

  // A tab just tapped or dragged to, kept until the route catches up so the marker doesn't flick back to the old tab.
  const [pending, setPending] = useState<{ to: number; from: number } | null>(null);
  if (pending && active !== pending.from) setPending(null);
  // Where the marker rests: the active tab, or the last one while no tab is active, so it fades rather than jumps.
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

  // A page swipe in progress: the marker sits between tabs as far as the pages have moved, then glides to where they land.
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
  // After a swipe lands the route catches up; the marker is already in its slot, so hand over without a second stretch.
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
    const distance = Math.abs(slotOfTab(position) - slotOfTab(previous.current));
    previous.current = position;
    // After a drag the marker is already under the finger; it just settles into the slot.
    if (skipStretch.current) {
      skipStretch.current = false;
      return;
    }
    if (!distance || !marker.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const stretch = 1 + Math.min(0.45, 0.18 * distance);
    marker.current.animate(
      // Squashes a little as it stretches, keeping roughly the same volume.
      [{ scale: '1 1' }, { scale: `${stretch} ${1 - (stretch - 1) * 0.35}`, offset: 0.35 }, { scale: '0.98 1.02', offset: 0.72 }, { scale: '1 1' }],
      { duration: 520, easing: 'ease-out' },
    );
  }, [position]);

  function measure(clientX: number, clientY: number): Drag {
    const rect = list.current!.getBoundingClientRect();
    const at = (clientX - rect.left - TABS_INSET) / ((rect.width - 2 * TABS_INSET) / BAR_SLOTS);
    return {
      position: Math.min(Math.max(at - 0.5, 0), BAR_SLOTS - 1),
      hover: tabAtSlot(at),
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
      className="glass pointer-events-auto relative flex h-14 touch-none select-none rounded-full p-1 [-webkit-touch-callout:none]"
    >
      {/* As wide as a tab, so moving it by its own width moves it by one. */}
      <span
        aria-hidden
        className={`pointer-events-none absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/var(--slots))] will-change-[translate] ${following ? 'transition-none' : swipe ? (swipe.settling ? 'transition-[translate] duration-[280ms] ease-[cubic-bezier(.2,.8,.2,1)]' : 'transition-none') : 'transition-[translate,opacity] duration-[400ms] ease-[cubic-bezier(.22,1,.36,1)]'} ${active >= 0 || following ? 'opacity-100' : 'opacity-0'}`}
        style={{ '--slots': BAR_SLOTS, translate: `${(following ? drag.position : slotOfTab(swipe ? swipe.position : position)) * 100}% 0` } as CSSProperties}
      >
        <span ref={marker} className={`glass-highlight block size-full rounded-full transition-transform duration-200 ease-out ${following ? 'scale-[1.1]' : ''}`} />
      </span>
      {TABS.map(({ href, label, icon: Icon }, index) => {
        const isActive = index === active;
        const isHighlighted = index === highlighted;
        return (
          <Fragment key={href}>
            {index === TABS_BEFORE_ADD ? <li aria-hidden className="min-w-0 flex-1" /> : null}
            <li className="relative min-w-0 flex-1">
              <a
                href={href}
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
                  // Move the marker on the tap rather than when the new page has loaded.
                  if (index !== active) setPending({ to: index, from: active });
                  goToTab(href);
                }}
                className={`relative flex h-full flex-col items-center justify-center gap-1 text-[11px] leading-none transition-[color,transform] duration-200 active:scale-95 ${isHighlighted ? 'text-ink' : 'text-[#b4b4ba] hover:text-ink'}`}
              >
                <input
                  ref={toggle => {
                    switches.current[index] = toggle;
                    toggle?.setAttribute('switch', '');
                  }}
                  type="checkbox"
                  tabIndex={-1}
                  aria-hidden
                  className={switchClass}
                />
                <Icon size={20} strokeWidth={isHighlighted ? 2 : 1.5} aria-hidden />
                {label}
              </a>
            </li>
          </Fragment>
        );
      })}
    </ul>
  );
}
