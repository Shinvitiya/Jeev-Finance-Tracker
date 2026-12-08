'use client';

import { useEffect } from 'react';

/** Places where the browser's own menu and dragging are still wanted: fields you type in. */
const EDITABLE = 'input, textarea, [contenteditable="true"], [data-selectable]';

/**
 * Browser behaviours a native app doesn't have: the long-press or right-click context menu (link options, "save image"),
 * and dragging links and images around. Android Chrome shows that menu on a long press, which the CSS alone can't stop.
 * Fields you type in keep theirs, so you can still paste. Render once, near the root.
 */
export function NativeFeel() {
  useEffect(() => {
    const block = (event: Event) => {
      if (event.target instanceof Element && event.target.closest(EDITABLE)) return;
      event.preventDefault();
    };
    document.addEventListener('contextmenu', block);
    document.addEventListener('dragstart', block);
    return () => {
      document.removeEventListener('contextmenu', block);
      document.removeEventListener('dragstart', block);
    };
  }, []);
  return null;
}
