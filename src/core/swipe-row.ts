/*
 * The movement of a list row that is swiped right to show a bin. Kept apart from the component so it can be tested. Distances
 * are in px, times in ms and speeds in px/ms; right is positive.
 */

/** How far an open row sits to the right, which is the room the bin has. */
export const ROW_OPEN_PX = 76;
/** How quickly the row settles. Higher is snappier. */
const STIFFNESS = 0.021;
const FRAME_MS = 1000 / 60;
/** Close enough to the end, and slow enough, to stop. */
const REST_PX = 0.4;
const REST_SPEED = 0.01;
const MAX_FRAMES = 60;

/**
 * Where the row sits when the finger has pulled it to `pulled`. It follows the finger exactly until the bin is fully shown, then
 * gives way less and less, so the end can be felt. It never goes left of its resting place.
 */
export function rowOffset(pulled: number): number {
  if (pulled <= 0) return 0;
  if (pulled <= ROW_OPEN_PX) return pulled;
  const past = pulled - ROW_OPEN_PX;
  return ROW_OPEN_PX + (past * 0.4) / (1 + past / 240);
}

/** Whether a row let go at `offset`, moving at `velocity`, ends open: it goes to whichever end it was heading for. */
export function rowEndsOpen(offset: number, velocity: number): boolean {
  return offset + velocity * 110 > ROW_OPEN_PX / 2;
}

/**
 * The row's position at each 60th of a second as it glides from `from` to `to`. It is a spring without any bounce that starts at
 * the finger's own speed, so letting go never makes the row jump or stall. The first is `from`, the last exactly `to`.
 */
export function settleFrames(from: number, to: number, velocity = 0): number[] {
  const distance = from - to;
  const drift = velocity + STIFFNESS * distance;
  const frames = [from];
  for (let i = 1; i < MAX_FRAMES; i += 1) {
    const t = i * FRAME_MS;
    const decay = Math.exp(-STIFFNESS * t);
    const offset = (distance + drift * t) * decay;
    const speed = (drift - STIFFNESS * (distance + drift * t)) * decay;
    if (Math.abs(offset) < REST_PX && Math.abs(speed) < REST_SPEED) break;
    frames.push(to + offset);
  }
  frames.push(to);
  return frames;
}

/** How long those frames take to play. */
export function framesDuration(frames: readonly number[]): number {
  return (frames.length - 1) * FRAME_MS;
}
