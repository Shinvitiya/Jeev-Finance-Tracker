/**
 * Swipe-down-to-close for full-screen sheets, following how iOS sheets behave. There's no minimum duration: a downward
 * drag moves the sheet only when its content is scrolled to the top (otherwise it's a scroll), and on release the sheet
 * closes if it would coast past halfway, judged by where the finger's momentum would carry it (Apple, "Designing Fluid
 * Interfaces", WWDC 2018). So a quick short flick closes it, and a slow half drag doesn't.
 */

/** iOS's normal scroll deceleration: velocity kept per millisecond (UIScrollView.DecelerationRate.normal). */
const DECELERATION = 0.998;

/** How far (px) something moving at `velocity` (px/ms) would coast before stopping, at iOS's normal deceleration. */
export function projectMomentum(velocity: number, deceleration = DECELERATION): number {
  return (velocity * deceleration) / (1 - deceleration);
}

/** Share of the sheet's height the projected position must pass to close it. */
export const CLOSE_AT = 0.5;

/** Whether a sheet dragged `offset` px down and let go at `velocity` px/ms (down is positive) should close. */
export function sheetShouldClose({ offset, velocity, height }: { offset: number; velocity: number; height: number }): boolean {
  if (offset <= 0) return false;
  return offset + projectMomentum(velocity) > height * CLOSE_AT;
}
