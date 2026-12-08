'use client';

import { useEffect, useState } from 'react';

/**
 * Slides its content open and closed. The height animates through a grid row going from 0fr to 1fr, so it needs no measuring and
 * follows the content if it changes size. The content is only in the page while open or animating, which keeps long lists light.
 */
export function Collapse({ open, children }: { open: boolean; children: React.ReactNode }) {
  const [mounted, setMounted] = useState(open);
  const [armed, setArmed] = useState(open);
  // Opening mounts at once (derived from the prop), but only grows after a frame at the collapsed size.
  if (open && !mounted) setMounted(true);

  useEffect(() => {
    if (open) {
      const frame = requestAnimationFrame(() => requestAnimationFrame(() => setArmed(true)));
      return () => cancelAnimationFrame(frame);
    }
    // Fallback in case no transition end arrives (reduced motion, or the tab was hidden).
    const timer = setTimeout(() => { setMounted(false); setArmed(false); }, 350);
    return () => clearTimeout(timer);
  }, [open]);

  const expanded = open && armed;
  if (!mounted) return null;
  return (
    <div
      className="grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none"
      style={{ gridTemplateRows: expanded ? '1fr' : '0fr', opacity: expanded ? 1 : 0 }}
      onTransitionEnd={event => { if (event.target === event.currentTarget && !open) { setMounted(false); setArmed(false); } }}
    >
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}
