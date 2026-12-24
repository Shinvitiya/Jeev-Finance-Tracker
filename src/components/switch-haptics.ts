/*
 * iPhone haptics for controls you can both tap and slide from: the tab bar and the add button. The only haptic a web page can
 * play on iOS is the tick of a switch (<input type="checkbox" switch>), so each control is covered by an invisible one.
 * Toggling it changes nothing else.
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
export const SWITCH_HOLD_MS = 250;

/** Pending hand-backs of a switch to its tab, so a new slide on the same tab can cancel the last one's. */
const restoreTimers = new WeakMap<HTMLInputElement, ReturnType<typeof setTimeout>>();
/** The most ticks owed to a fast slide at once; more than this would play long after the finger has gone past. */
export const MAX_OWED_TICKS = 3;
/** A finger that has paused this long (ms) no longer owes ticks for tabs it crossed before. */
export const OWED_STALE_MS = 150;

/** Stretches the switch under the finger at `clientX`, with the finger on the given side of its middle. */
export function placeSwitch(toggle: HTMLInputElement, clientX: number, side: 0 | 1) {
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
export function restoreSwitch(toggle: HTMLInputElement, startedAt: number) {
  toggle.style.cssText = 'display:none';
  void toggle.offsetWidth;
  clearTimeout(restoreTimers.get(toggle));
  restoreTimers.set(toggle, setTimeout(() => toggle.removeAttribute('style'), Math.max(0, startedAt + SWITCH_HOLD_MS + 50 - performance.now())));
}

/** The classes of the switch itself, filling the control it belongs to. */
export const switchClass = 'absolute inset-0 m-0 size-full cursor-pointer appearance-none rounded-full opacity-0 [-webkit-tap-highlight-color:transparent]';
