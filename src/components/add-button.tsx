'use client';

import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { itemsSummary, itemsTotal, parseItems } from '@/core/cost-templates';
import { formatMoney } from '@/core/money';
import { DIAL_REST_PX, dialAt, dialSettle, dialStep, dialTravel, type DialTarget } from '@/core/template-dial';
import { useFinance } from './finance-provider';
import { selectionTick, switchControlTap, usesNativeSwitch } from './haptics';
import { MAX_OWED_TICKS, OWED_STALE_MS, placeSwitch, restoreSwitch, SWITCH_HOLD_MS, switchClass } from './switch-haptics';
import { DIAL_ENTRY_PX, DIAL_TOP, TemplateDial, type DialEntry } from './template-dial';

const NEW_TRANSACTION = '/transaction/new';
/** How long to press before the dial opens: about what an iPhone's Home Screen takes, a touch quicker. */
const HOLD_MS = 400;
/** Moving further than this (px) before then means the finger is on its way elsewhere. */
const SLOP_PX = 10;
/** How long "Logged" stays up, with its way back, in ms. */
const UNDO_MS = 6000;

interface Gesture {
  pointerId: number;
  touch: boolean;
  x: number;
  y: number;
  startedAt: number;
  /** The dial is open and following this finger. */
  open: boolean;
  /** The finger has been off the button, so lifting back on it is a change of mind. */
  left: boolean;
  /** The dial was already open, left there by an earlier press. */
  reopened: boolean;
  step: number;
  index: number | null;
  /** iPhone ticks: see switch-haptics.ts. */
  side: 0 | 1;
  owed: number;
  lastMove: number;
}

/**
 * The round "add" button. A tap opens the form for a new transaction. Pressing and holding opens the template dial instead:
 * keep the finger down and slide to turn it, and lift to log the template at the marker. Sliding back to the button cancels.
 * Lifting without having slid leaves the dial open, to tap a template or drag the dial.
 */
export function AddButton() {
  const router = useRouter();
  const { accounts, categories, costTemplates, logCostTemplate, deleteTransaction } = useFinance();
  const [phase, setPhase] = useState<'closed' | 'sliding' | 'resting'>('closed');
  const [picked, setPicked] = useState<number | null>(null);
  /** Where the dial is turning to, in templates. A ref, as it changes with every movement and the dial draws itself. */
  const target = useRef<DialTarget>({ position: 0, held: false });
  const [logged, setLogged] = useState<{ name: string; amount: string; ids: string[] } | null>(null);
  const gesture = useRef<Gesture | null>(null);
  const hold = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const toggle = useRef<HTMLInputElement | null>(null);
  const swallowClick = useRef(false);
  /** Bringing the dial to rest on a template once a mouse's wheel stops. */
  const settle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** Dragging the dial itself once it's left open. */
  const wheel = useRef<{ pointerId: number; y: number; from: number; moved: boolean; lastY: number; lastAt: number; velocity: number } | null>(null);

  const templates = costTemplates.map(template => ({ template, items: parseItems(template.items_json) })).filter(t => t.items.length);
  const entries: DialEntry[] = templates.length ? templates.map(({ template, items }) => {
    const summary = itemsSummary(items);
    return {
      id: template.id, name: template.name, summary: summary === template.name ? '' : summary,
      amount: formatMoney(itemsTotal(items), template.currency), category: categories.find(c => c.id === items[0].category_id),
    };
  }) : [{ id: 'new', name: 'New template', summary: 'Log costs you often repeat', amount: null }];

  // A plain link rather than <Link>, so it isn't prefetched for us.
  useEffect(() => { router.prefetch(NEW_TRANSACTION); }, [router]);
  useEffect(() => () => { clearTimeout(hold.current); clearTimeout(settle.current); }, []);

  useEffect(() => {
    if (!logged) return;
    const timer = setTimeout(() => setLogged(null), UNDO_MS);
    return () => clearTimeout(timer);
  }, [logged]);

  useEffect(() => {
    if (phase === 'closed') return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase]);

  function close() {
    clearTimeout(hold.current);
    setPhase('closed');
  }

  function pick(index: number) {
    close();
    const chosen = templates[index];
    if (!chosen) return router.push('/templates/new');
    const { template, items } = chosen;
    // The usual account may have been deleted since.
    const accountId = accounts.some(a => a.id === template.account_id && !a.is_archived) ? template.account_id : null;
    const ids = logCostTemplate(items, { currency: template.currency, accountId });
    setLogged({ name: template.name, amount: formatMoney(itemsTotal(items), template.currency), ids });
  }

  function undo() {
    logged?.ids.forEach(deleteTransaction);
    setLogged(null);
  }

  /** Starts following the finger. On an iPhone its next movement ticks, however small, to say the dial is there. */
  function open(current: Gesture) {
    current.open = true;
    current.owed = 1;
    current.lastMove = performance.now();
    selectionTick();
    setLogged(null);
    target.current = { position: dialAt(0, current.step, entries.length).position, held: true };
    setPicked(null);
    setPhase('sliding');
  }

  function onPointerDown(event: PointerEvent<HTMLAnchorElement>) {
    swallowClick.current = false;
    if (gesture.current || (event.pointerType === 'mouse' && event.button !== 0)) return;
    const button = event.currentTarget;
    const { pointerId, clientX: x, clientY: y } = event;
    const current: Gesture = {
      pointerId, touch: event.pointerType === 'touch', x, y, startedAt: performance.now(), open: false, left: false, reopened: phase === 'resting',
      step: dialStep(entries.length, y - window.innerHeight * DIAL_TOP), index: null, side: 0, owed: 0, lastMove: 0,
    };
    gesture.current = current;
    const start = () => {
      if (gesture.current !== current) return;
      // Keep receiving the mouse's moves wherever it goes; a touch already stays with the element it started on.
      if (!current.touch) button.setPointerCapture(pointerId);
      open(current);
    };
    if (current.reopened) start();
    else hold.current = setTimeout(start, HOLD_MS);
  }

  function onPointerMove(event: PointerEvent<HTMLAnchorElement>) {
    const current = gesture.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    if (!current.open) {
      if (Math.hypot(dx, dy) > SLOP_PX) { clearTimeout(hold.current); gesture.current = null; }
      return;
    }
    const travel = dialTravel(dx, dy);
    if (travel >= DIAL_REST_PX) current.left = true;
    const next = dialAt(travel, current.step, entries.length, current.index);
    target.current = { position: next.position, held: true };
    const nativeTicks = current.touch && toggle.current && usesNativeSwitch();
    const now = performance.now();
    if (now - current.lastMove > OWED_STALE_MS && current.owed > 1) current.owed = 0;
    current.lastMove = now;
    if (next.index !== current.index) {
      if (!nativeTicks) selectionTick();
      else current.owed = Math.min(MAX_OWED_TICKS, current.owed + Math.max(1, Math.abs((next.index ?? 0) - (current.index ?? 0))));
      current.index = next.index;
      setPicked(next.index);
    }
    if (nativeTicks) {
      if (current.owed > 0 && now - current.startedAt >= SWITCH_HOLD_MS) {
        current.side = current.side ? 0 : 1;
        current.owed -= 1;
      }
      placeSwitch(toggle.current!, event.clientX, current.side);
    }
  }

  function finish(event: PointerEvent<HTMLAnchorElement>, cancelled: boolean) {
    const current = gesture.current;
    if (!current || current.pointerId !== event.pointerId) return;
    clearTimeout(hold.current);
    gesture.current = null;
    if (!current.open) return;
    if (current.touch && toggle.current) restoreSwitch(toggle.current, current.startedAt);
    // The release may also click the button; the hold has already decided.
    ignoreNextClick();
    if (cancelled) return close();
    if (current.index != null) return pick(current.index);
    if (current.left || current.reopened) return close();
    target.current = { position: 0, held: false };
    setPicked(0);
    setPhase('resting');
  }

  /** For the click a release may be about to make. It never comes on an iPhone, so this doesn't wait for it for long. */
  function ignoreNextClick() {
    swallowClick.current = true;
    setTimeout(() => { swallowClick.current = false; }, 50);
  }

  function turnWheel(position: number, held: boolean) {
    const clamped = Math.min(entries.length - 1, Math.max(0, position));
    const index = Math.round(clamped);
    target.current = { position: clamped, held };
    if (index === picked) return;
    selectionTick();
    setPicked(index);
  }

  const isOpen = phase !== 'closed';
  const hint = phase === 'resting' ? 'Tap one to log it' : picked == null ? 'Slide up to choose' : templates.length ? 'Lift to log' : 'Lift to create one';
  return (
    <>
      {isOpen ? (
        <div
          className="pointer-events-auto fixed inset-0 touch-none overflow-hidden bg-background/96 animate-[fade-in_.18s_ease-out]"
          onPointerDown={event => {
            if (phase !== 'resting' || wheel.current) return;
            swallowClick.current = false;
            wheel.current = { pointerId: event.pointerId, y: event.clientY, from: target.current.position, moved: false, lastY: event.clientY, lastAt: event.timeStamp, velocity: 0 };
          }}
          onPointerMove={event => {
            const drag = wheel.current;
            if (!drag || drag.pointerId !== event.pointerId) return;
            const dy = drag.y - event.clientY;
            if (!drag.moved && Math.abs(dy) > SLOP_PX) {
              drag.moved = true;
              // Start from here, so the dial doesn't leap by the distance it took to tell this from a tap.
              drag.y = event.clientY;
            }
            if (!drag.moved) return;
            const elapsed = event.timeStamp - drag.lastAt;
            if (elapsed > 0) drag.velocity = 0.6 * ((drag.lastY - event.clientY) / DIAL_ENTRY_PX / elapsed) * 1000 + 0.4 * drag.velocity;
            drag.lastY = event.clientY;
            drag.lastAt = event.timeStamp;
            turnWheel(drag.from + (drag.y - event.clientY) / DIAL_ENTRY_PX, true);
          }}
          onPointerUp={event => {
            const drag = wheel.current;
            if (!drag || drag.pointerId !== event.pointerId) return;
            wheel.current = null;
            if (!drag.moved) return;
            // The end of a drag isn't a tap on whatever is under the finger.
            ignoreNextClick();
            // A finger that stopped before lifting isn't flicking.
            turnWheel(dialSettle(target.current.position, event.timeStamp - drag.lastAt > 100 ? 0 : drag.velocity, entries.length), false);
          }}
          onPointerCancel={() => { wheel.current = null; }}
          onWheel={event => {
            if (phase !== 'resting') return;
            turnWheel(target.current.position + event.deltaY / DIAL_ENTRY_PX, true);
            clearTimeout(settle.current);
            settle.current = setTimeout(() => { turnWheel(dialSettle(target.current.position, 0, entries.length), false); }, 120);
          }}
          onClickCapture={event => {
            if (!swallowClick.current) return;
            swallowClick.current = false;
            event.stopPropagation();
          }}
          onClick={close}
        >
          <div className="relative mx-auto h-full max-w-md">
            <TemplateDial entries={entries} target={target} picked={picked} onPick={phase === 'resting' ? pick : undefined} />
            {/* Clear of the thumb on the button, which is in the middle of the bar. */}
            <div className="absolute inset-x-4 bottom-[calc(max(0.75rem,env(safe-area-inset-bottom)-0.5rem)+5.5rem)] text-center">
              <p>
                <span className="block text-sm font-medium text-ink">{hint}</span>
                <span className="block text-xs text-muted">{phase === 'resting' ? 'Or drag to turn the dial' : 'Back to the button cancels'}</span>
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {logged ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-full pb-2">
          <div role="status" className="pointer-events-auto mx-auto flex max-w-sm items-center gap-3 rounded-2xl bg-surface-alt py-1.5 pl-4 pr-1.5 ring-1 ring-white/5 animate-[fade-up_.22s_ease-out]">
            <span className="min-w-0 truncate text-sm text-ink">Logged {logged.name}</span>
            <span className="mr-auto shrink-0 text-sm tabular-nums text-muted">{logged.amount}</span>
            <button type="button" onClick={undo} className="h-9 shrink-0 rounded-xl px-3 text-sm font-medium text-ink hover:bg-line">Undo</button>
          </div>
        </div>
      ) : null}

      {/* Not a <Link>: it would stop the tap's default action, and with it the switch's tick. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a
        href={NEW_TRANSACTION}
        aria-label={isOpen ? 'Close templates' : 'Add transaction'}
        title={isOpen ? undefined : 'Hold for templates'}
        draggable={false}
        // Its haptics come from its own switch (below), not the library's tap catcher.
        data-no-haptic
        data-vibration-ignore
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={event => finish(event, false)}
        onPointerCancel={event => finish(event, true)}
        onClick={event => {
          if (swallowClick.current) {
            swallowClick.current = false;
            event.preventDefault();
            return;
          }
          // As in the tab bar: a tap lands on the switch, which takes the click; a keyboard's would follow the link.
          if (!(event.target instanceof HTMLInputElement)) event.preventDefault();
          switchControlTap();
          if (isOpen) close(); else router.push(NEW_TRANSACTION);
        }}
        className={`pointer-events-auto absolute inset-0 m-auto flex size-12 touch-none select-none items-center justify-center rounded-full bg-ink text-background transition-transform duration-300 ease-out [-webkit-touch-callout:none] ${isOpen ? '' : 'active:scale-90'}`}
      >
        <input
          ref={element => {
            toggle.current = element;
            element?.setAttribute('switch', '');
          }}
          type="checkbox" tabIndex={-1} aria-hidden className={switchClass}
        />
        <Plus size={20} strokeWidth={1.5} className={`transition-[rotate] duration-200 ${isOpen ? 'rotate-45' : ''}`} />
      </a>
    </>
  );
}
