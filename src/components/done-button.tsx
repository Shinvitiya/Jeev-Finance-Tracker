'use client';

import { Check } from 'lucide-react';
import { useEffect, useState } from 'react';

const SHOWN_MS = 1800;

/**
 * A main button that shows its action went through: it turns green with a tick for a moment. It can't be pressed again in that
 * time, so a second tap doesn't record the same thing twice. `onPress` returns false when nothing was done, such as a missing field.
 */
export function DoneButton({ children, done, onPress }: { children: React.ReactNode; done: string; onPress: () => boolean }) {
  const [pressed, setPressed] = useState(false);
  useEffect(() => {
    if (!pressed) return;
    const timer = setTimeout(() => setPressed(false), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [pressed]);

  return (
    <button type="button" disabled={pressed} onClick={() => { if (onPress()) setPressed(true); }}
      className={`flex h-11 w-full items-center justify-center gap-2 rounded-lg text-[14px] font-medium text-background transition-[background-color,transform] duration-200 active:scale-[.98] ${pressed ? 'bg-income' : 'bg-ink'}`}>
      {pressed ? <><Check size={18} strokeWidth={2.5} aria-hidden className="animate-[icon-pop_.3s_ease-out] motion-reduce:animate-none" />{done}</> : children}
    </button>
  );
}
