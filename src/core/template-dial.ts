/*
 * The template dial: press and hold the add button, slide, and templates turn past a fixed place until the finger lifts.
 * How far the finger is from where it pressed is all that matters, so going back turns the dial back, and going all the way
 * back to the button lets go of every template.
 */

/** Closer to the button than this, in px, nothing is picked. */
export const DIAL_REST_PX = 28;
/** How far the finger moves from one template to the next, in px: comfortable, and the least when there are many. */
const STEP_MAX = 46;
const STEP_MIN = 22;

/** How far the finger has slid from the button. Up and left both count, as a thumb swings in an arc; down and right don't. */
export function dialTravel(dx: number, dy: number): number {
  return Math.hypot(Math.min(dx, 0), Math.min(dy, 0));
}

/** The distance between templates that lets a finger with `room` px above it reach the last one. */
export function dialStep(count: number, room: number): number {
  return Math.min(STEP_MAX, Math.max(STEP_MIN, (room - DIAL_REST_PX) / Math.max(count, 1)));
}

/** How much the dial slows over a template and hurries between two, from 0 (not at all) to 1 (it stops on each). */
const NOTCH = 0.3;
/** Where the dial waits before anything is picked, in templates: just short of the first, which then rises to the marker. */
const REST_POSITION = -0.75;
/** How far past halfway to the next template, in steps, before it's picked, so a finger resting there doesn't flicker. */
const STICK = 0.06;

/** Bends an even slide into one with a soft notch at each template. Smooth all the way: no jumps and no corners. */
function notched(position: number): number {
  return position - (NOTCH * Math.sin(2 * Math.PI * position)) / (2 * Math.PI);
}

/**
 * Which template is picked after sliding `travel`, or null at the button, and where the dial should turn to, counted in
 * templates. `current` is the one picked until now.
 */
export function dialAt(travel: number, step: number, count: number, current: number | null = null): { index: number | null; position: number } {
  // The first template has a whole step to itself, like the others.
  const exact = Math.min(Math.max(count - 1, 0), Math.max(REST_POSITION, (travel - DIAL_REST_PX) / step - 0.5));
  const position = notched(exact);
  if (count < 1 || travel < DIAL_REST_PX) return { index: null, position };
  if (current != null && current < count && Math.abs(exact - current) <= 0.5 + STICK) return { index: current, position };
  return { index: Math.max(0, Math.round(exact)), position };
}

/** Where a dial let go of at `position`, turning at `velocity` templates a second, comes to rest: on a template. */
export function dialSettle(position: number, velocity: number, count: number): number {
  return Math.min(Math.max(count - 1, 0), Math.max(0, Math.round(position + velocity * 0.18)));
}

/** Where the dial should turn to, in templates, and whether a finger is turning it there or it's gliding there by itself. */
export interface DialTarget { position: number; held: boolean }

/** Where the dial is, in templates, and how fast it's turning, in templates a second. */
export interface DialMotion { position: number; velocity: number }

/** How eagerly the dial closes in on its target, per second: right behind a finger, unhurried once let go. */
const HELD_PACE = 36;
const FREE_PACE = 12;

/**
 * One frame of the dial following its target, like a spring that doesn't bounce. It speeds up and slows down rather than
 * changing speed at once, so letting go carries on from the finger's own speed. The same at any frame rate.
 */
export function dialFollow({ position, velocity }: DialMotion, target: DialTarget, elapsedMs: number): DialMotion {
  const pace = target.held ? HELD_PACE : FREE_PACE;
  const seconds = elapsedMs / 1000;
  const gap = position - target.position;
  const pull = velocity + pace * gap;
  const fade = Math.exp(-pace * seconds);
  const next = { position: target.position + (gap + pull * seconds) * fade, velocity: (velocity - pace * pull * seconds) * fade };
  return Math.abs(next.position - target.position) < 0.0005 && Math.abs(next.velocity) < 0.01 ? { position: target.position, velocity: 0 } : next;
}
