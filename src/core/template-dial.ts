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

/**
 * Which template is picked after sliding `travel`, or null at the button, and where the dial has turned to. It leans only
 * part of the way towards the next template before going over to it, so each one feels like a notch.
 */
export function dialAt(travel: number, step: number, count: number): { index: number | null; position: number } {
  if (count < 1 || travel < DIAL_REST_PX) return { index: null, position: 0 };
  // The first template has a whole step to itself, like the others.
  const exact = Math.min(count - 1, Math.max(0, (travel - DIAL_REST_PX) / step - 0.5));
  const index = Math.round(exact);
  return { index, position: index + (exact - index) * 0.4 };
}
