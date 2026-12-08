'use client';

import { useEffect } from 'react';
import { engine, haptic } from 'vibration';

/** What counts as a button for haptics. Opt an element out with `data-no-haptic`. */
const TAPPABLE = 'button, a[href], [role="button"], [role="tab"], summary';

/**
 * Haptics come from the `vibration` library, which picks what the device can do: the Vibration API on Android, and on
 * iPhone the tick of a native switch. iOS 26.5+ plays that tick only for the user's own tap, so on those iPhones the
 * library catches each tap's click on a tiny invisible label inside the tapped element and lets the click carry on to
 * the page. iOS gives one fixed-strength tick per tap; Android follows the pattern's strength.
 */

/**
 * A light tick for a selection changing under a moving finger, like sliding across the tab bar. Android only: on
 * iPhone a control ticks mid-slide only through a switch under the finger (the tab bar does this itself).
 */
export function selectionTick() {
  if (engine === 'vibrate') haptic('selection');
}

/** Whether haptics here come from the tick of a native switch (iPhone), rather than the Vibration API (Android). */
export function usesNativeSwitch() {
  return engine === 'ios-relay' || engine === 'ios-switch';
}

/**
 * For controls that bring their own switch (like the tab bar's) instead of using the library's: plays the tap
 * haptic where the switch can't, which is Android. On iPhone the switch has already ticked.
 */
export function switchControlTap() {
  if (engine === 'vibrate') haptic('medium');
}

/**
 * Gives every button and link in the app a haptic tap, with no wiring per button. Disabled controls stay silent, and
 * `data-no-haptic` opts an element out. Render once, near the root.
 */
export function HapticTaps() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      const target = event.target.closest(TAPPABLE);
      if (!target || target.closest('[data-no-haptic]') || target.matches(':disabled, [aria-disabled="true"]')) return;
      haptic('medium');
    };
    document.addEventListener('click', onClick, { capture: true });
    return () => document.removeEventListener('click', onClick, { capture: true });
  }, []);
  return null;
}
