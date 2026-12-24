'use client';

import { useEffect, useRef, useState } from 'react';
import { formatMoney, moneyParts } from '@/core/money';

const ROLL_MS = 650;
/** Figures that have already counted up from zero since the app opened. They only do it once. */
const counted = new Set<string>();

/**
 * Follows `target`, counting up or down to it when it changes. With `from`, the first look since the app opened counts up from
 * zero too. Someone who has asked their phone for less motion gets the new number at once.
 */
function useRolling(target: number, from?: string): number {
  const [shown, setShown] = useState(() => (from && !counted.has(from) ? 0 : target));
  const last = useRef(shown);
  useEffect(() => {
    if (from) counted.add(from);
    const start = last.current;
    if (start === target) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let began: number | null = null;
    let frame = requestAnimationFrame(function step(now) {
      began ??= now;
      const t = still ? 1 : Math.min(1, (now - began) / ROLL_MS);
      const value = t === 1 ? target : Math.round(start + (target - start) * (1 - (1 - t) ** 4));
      last.current = value;
      setShown(value);
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [target, from]);
  return shown;
}

/** How wide an amount is, in ems of the figure's font (Geist with every digit the same width), without its currency. */
export function figureEms(minor: number, currency = 'LKR', cents = true): number {
  const { sign, whole, cents: fraction } = moneyParts(minor, currency);
  return [...`${sign}${whole}${cents ? fraction : ''}`].reduce((ems, c) => ems + (/\d/.test(c) ? 0.615 : c === '-' ? 0.43 : 0.22), 0);
}

/**
 * A large amount that always stays on one line inside its box: `size` px, or smaller when it is too long for the width there is.
 * It counts to its new value when it changes. `ems` fits it as if it were that wide, to keep figures side by side the same size.
 */
export function Figure({ minor, currency = 'LKR', size, showCurrency = true, cents = true, ems = 0, countFrom, className = '' }: {
  minor: number; currency?: string; size: number; showCurrency?: boolean; cents?: boolean; ems?: number;
  /** A name for this figure, to count it up from zero the first time it is seen. */
  countFrom?: string;
  className?: string;
}) {
  const parts = moneyParts(useRolling(minor, countFrom), currency);
  const width = Math.max(ems, figureEms(minor, currency, cents));
  const label = showCurrency ? Math.min(16, Math.max(12, size * 0.3)) : 0;
  // The currency takes about 1.9 of its own ems, and a space.
  const room = showCurrency ? `100cqw - ${Math.ceil(label * 1.9 + 8)}px` : '100cqw';
  return (
    <span className={`@container block ${className}`}>
      <span className="sr-only">{formatMoney(minor, currency)}</span>
      <span aria-hidden className={`block whitespace-nowrap tabular-nums ${size > 24 ? 'tracking-[-0.03em]' : ''}`} style={{ fontSize: `min(${size}px, calc((${room}) / ${width.toFixed(2)}))` }}>
        {showCurrency ? <span className="mr-2 tracking-normal opacity-60" style={{ fontSize: label }}>{parts.currency}</span> : null}
        {parts.sign}{parts.whole}{cents ? <span className="opacity-50">{parts.cents}</span> : null}
      </span>
    </span>
  );
}
