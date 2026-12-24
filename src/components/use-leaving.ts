'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/** Holds what a dialog or menu shows for a moment after it is closed, so it can animate away instead of vanishing. */
export function useLeaving<T>(ms: number) {
  const [state, setState] = useState<{ value: T; leaving: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const open = useCallback((value: T) => { clearTimeout(timer.current); setState({ value, leaving: false }); }, []);
  const close = useCallback(() => {
    clearTimeout(timer.current);
    setState(now => (now ? { ...now, leaving: true } : null));
    timer.current = setTimeout(() => setState(null), ms);
  }, [ms]);
  return { shown: state?.value ?? null, leaving: state?.leaving ?? false, open, close };
}
