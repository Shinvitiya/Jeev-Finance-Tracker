import type { Motion } from '@/core/page-motion';
import { copyBar, copyPage, visibleMain } from './page-main';

/** The curve and time of an iPhone's own page change: quick off the mark, with a long soft landing. */
const GLIDE = 'cubic-bezier(.32,.72,0,1)';
const TIMES: Record<Motion, number> = { push: 420, pop: 380, present: 460, dismiss: 360, tab: 260 };
/** How quickly a main page fades when another takes over. */
const LEAVE_MS = 80;
/** How far the page underneath moves while another slides over it, as a part of the screen's width. */
const PARALLAX = 0.28;
const PUSH_DIM = 0.35;
const SHEET_DIM = 0.45;
/** Tablets and computers: pages are a narrow column there, and sliding one across a wide window looks lost. */
const WIDE = '(min-width: 640px)';
/** A page held still while the one after next loads never stays longer than this, whatever happens. */
const HOLD_MS = 700;

let stop: (() => void) | null = null;

/** Finishes any page change at once, for when a finger or another page change takes over. */
export function endPageMotion() {
  stop?.();
}

interface Layer { box: HTMLDivElement; shade: HTMLDivElement; remove: () => void }

/** The old page as a still picture filling the screen, under the new page or over it, with a shade on whichever is lower. */
function layOut(old: HTMLElement, scrollY: number, kind: Motion | 'hold'): Layer {
  const over = kind !== 'push' && kind !== 'present';
  const level = !over ? '-10' : kind === 'dismiss' ? '30' : '15';
  const box = document.createElement('div');
  box.dataset.pageCopy = '';
  box.setAttribute('aria-hidden', 'true');
  box.inert = true;
  box.style.cssText = `position:fixed;inset:0;z-index:${level};overflow:hidden;pointer-events:none;background:var(--color-background)`;
  const page = document.createElement('div');
  page.style.cssText = `display:flex;min-height:100%;flex-direction:column;translate:0 ${-scrollY}px`;
  const { copy, settle } = copyPage(old);
  page.append(copy);
  box.append(page);
  const bar = kind === 'present' ? copyBar() : null;
  if (bar) box.append(bar);

  const shade = document.createElement('div');
  shade.dataset.pageCopy = '';
  shade.style.cssText = `position:fixed;inset:0;z-index:${kind === 'dismiss' ? 25 : 12};background:#000;opacity:0;pointer-events:none`;
  if (over) document.body.append(shade, box);
  else { box.append(shade); document.body.append(box); }
  settle();
  return { box, shade, remove: () => { box.remove(); shade.remove(); } };
}

/** Keeps the old page on screen, still, while the browser passes through another page on the way to the one wanted. */
export function holdPage(old: HTMLElement, scrollY: number) {
  stop?.();
  const layer = layOut(old, scrollY, 'hold');
  const timer = setTimeout(() => stop?.(), HOLD_MS);
  stop = () => { clearTimeout(timer); layer.remove(); stop = null; };
}

/**
 * Moves from the old page to the one that has just opened. Runs before the new page is first painted. The browser's own view
 * transitions aren't used: they don't run when going back, and they freeze the screen while they get ready.
 */
export function playPageMotion(asked: Motion, old: HTMLElement, scrollY: number, sideways: -1 | 1) {
  stop?.();
  let page = visibleMain();
  if (!page || document.hidden) return;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const kind = calm || window.matchMedia(WIDE).matches ? 'tab' : asked;
  const layer = layOut(old, scrollY, kind);
  const [width, height] = [window.innerWidth, window.innerHeight];
  const timing: KeyframeAnimationOptions = { duration: TIMES[kind], easing: GLIDE, fill: 'both' };

  const enter: Keyframe[] = {
    push: [{ translate: `${width}px 0` }, { translate: '0 0' }],
    pop: [{ translate: `${-PARALLAX * width}px 0` }, { translate: '0 0' }],
    present: [{ translate: `0 ${height}px` }, { translate: '0 0' }],
    dismiss: [],
    tab: [{ opacity: 0, translate: `${calm || kind !== asked ? 0 : sideways * 14}px 0` }, { opacity: 1, translate: '0 0' }],
  }[kind];
  const leave: Keyframe[] = {
    push: [{ translate: '0 0' }, { translate: `${-PARALLAX * width}px 0` }],
    pop: [{ translate: '0 0' }, { translate: `${width}px 0` }],
    present: [],
    dismiss: [{ translate: '0 0' }, { translate: `0 ${height}px` }],
    tab: [{ opacity: 1 }, { opacity: 0 }],
  }[kind];
  const dim = { push: [0, PUSH_DIM], pop: [PUSH_DIM, 0], present: [0, SHEET_DIM], dismiss: [SHEET_DIM, 0], tab: null }[kind];

  // A page has no background of its own, so whichever is on top gets one, with an edge to it.
  const cover = (element: HTMLElement) => {
    element.style.background = 'var(--color-background)';
    if (kind === 'present' || kind === 'dismiss') element.style.borderRadius = '16px 16px 0 0';
    element.style.boxShadow = '0 0 32px rgb(0 0 0 / .45)';
  };
  const uncover = (element: HTMLElement) => { for (const property of ['background', 'border-radius', 'box-shadow']) element.style.removeProperty(property); };
  if (kind === 'pop' || kind === 'dismiss') cover(layer.box);

  const start = (element: HTMLElement) => {
    if (kind === 'push' || kind === 'present') cover(element);
    // Between main pages the old one is all but gone before the new one shows, or their text would lie on top of each other.
    return enter.length ? element.animate(enter, kind === 'tab' ? { ...timing, delay: LEAVE_MS * 0.6, duration: TIMES.tab - LEAVE_MS * 0.6 } : timing) : null;
  };
  let entering = start(page);
  const others = [
    ...(leave.length ? [layer.box.animate(leave, kind === 'tab' ? { ...timing, duration: LEAVE_MS, easing: 'linear' } : timing)] : []),
    ...(dim ? [layer.shade.animate(dim.map(opacity => ({ opacity })), { ...timing, easing: 'ease-out' })] : []),
  ];
  document.documentElement.dataset.moving = '';

  // The page can still swap its loading shape for the real thing on the way in. That one carries on from the same spot.
  let frame = requestAnimationFrame(function follow() {
    const now = visibleMain();
    if (now && page && now !== page) {
      const at = entering?.currentTime ?? null;
      entering?.cancel();
      uncover(page);
      page = now;
      entering = start(now);
      if (entering) entering.currentTime = at;
    }
    frame = requestAnimationFrame(follow);
  });

  // On a timer rather than the animation's end, which never comes if the app is put away on the way.
  const timer = setTimeout(() => stop?.(), TIMES[kind]);
  stop = () => {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    entering?.cancel();
    if (page) uncover(page);
    others.forEach(animation => animation.cancel());
    layer.remove();
    delete document.documentElement.dataset.moving;
    stop = null;
  };
}
