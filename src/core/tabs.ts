/**
 * The app's main pages, in tab-bar order. Like the tabs of an iOS app, each is the root of its own stack: moving
 * between them replaces the page rather than stacking it, and a sideways swipe moves to the neighbouring one. Every
 * other page is a sub page, opened on top of a main page and closed with the back swipe.
 */
export const TAB_PATHS = ['/', '/activity', '/budgets', '/insights'] as const;

/** The tab bar has one more slot than there are tabs: the add button sits in the middle, before this tab. */
export const TABS_BEFORE_ADD = TAB_PATHS.length / 2;
export const BAR_SLOTS = TAB_PATHS.length + 1;

/** Where a place among the tabs is in the bar, in slots. Halfway between the tabs beside the add button is on the button. */
export function slotOfTab(tab: number): number {
  const left = TABS_BEFORE_ADD - 1;
  if (tab <= left) return tab;
  return tab >= TABS_BEFORE_ADD ? tab + 1 : left + (tab - left) * 2;
}

/** The tab at `at` slots from the left edge of the bar. Over the add button it is the nearer of the two beside it. */
export function tabAtSlot(at: number): number {
  const tab = at < TABS_BEFORE_ADD + 0.5 ? Math.min(Math.floor(at), TABS_BEFORE_ADD - 1) : Math.max(Math.floor(at) - 1, TABS_BEFORE_ADD);
  return Math.min(Math.max(tab, 0), TAB_PATHS.length - 1);
}

/** The path of an in-app link, without its query or hash. */
export function pathOf(href: string): string {
  return href.split(/[?#]/)[0] || '/';
}

/** The tab a page belongs to, counting sub pages under a tab's path; -1 for pages outside the tabs. */
export function tabIndexOf(pathname: string): number {
  return TAB_PATHS.findIndex(path => (path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(`${path}/`)));
}

/** Whether a page is one of the main pages itself, as opposed to a sub page. */
export function isTabRoot(pathname: string): boolean {
  return (TAB_PATHS as readonly string[]).includes(pathname);
}

/**
 * How far the page moves when dragged `offset` px past the first or last tab, where there's nothing to move to. It
 * follows the finger less and less, like iOS's rubber band, and never reaches the full `width`.
 */
export function rubberBand(offset: number, width: number): number {
  const distance = Math.abs(offset);
  return Math.sign(offset) * (1 - 1 / ((distance * 0.55) / width + 1)) * width;
}

/** A swipe past this share of the screen width opens the neighbouring tab, whatever its speed. */
export const SWIPE_DISTANCE = 0.35;
/** A flick at least this fast (px/ms) opens the neighbouring tab, however short. */
export const SWIPE_VELOCITY = 0.35;
/** A flick still has to move this far (px), so a jitter at the end of a tap isn't one. */
const FLICK_MIN_PX = 16;

/**
 * Where a sideways swipe on main page `index` ends when the finger lifts: 1 for the next tab (finger moved left), -1 for
 * the previous one, 0 to stay. `offset` is how far the finger moved (px, right is positive) and `velocity` how fast it
 * was moving at the end (px/ms). A flick back the other way cancels, like iOS.
 */
export function swipeOutcome({ offset, velocity, width, index }: {
  offset: number;
  velocity: number;
  width: number;
  index: number;
}): -1 | 0 | 1 {
  if (offset === 0) return 0;
  const direction = offset < 0 ? 1 : -1;
  const target = index + direction;
  if (target < 0 || target >= TAB_PATHS.length) return 0;
  if (velocity !== 0 && Math.sign(velocity) !== Math.sign(offset) && Math.abs(velocity) >= SWIPE_VELOCITY) return 0;
  const flicked = Math.abs(velocity) >= SWIPE_VELOCITY && Math.abs(offset) >= FLICK_MIN_PX;
  return flicked || Math.abs(offset) >= width * SWIPE_DISTANCE ? direction : 0;
}
