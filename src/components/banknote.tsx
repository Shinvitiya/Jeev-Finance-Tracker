/*
 * The cash account's artwork. Cash has no bank and no logo, so it is drawn as what it is: a banknote, on pale note paper with
 * one ink. The engraved patterns are worked out here rather than drawn, the way the machines that decorate real notes do it.
 */

export const NOTE_PAPER = '#cfe0cc';
const NOTE_INK = '#14412d';

/** One closed wavy ring. Turned a little and drawn again, copies of it weave into the rosette on a note. */
function ring(radius: number, depth: number, waves: number): string {
  const points = waves * 16;
  return `${Array.from({ length: points }, (_, i) => {
    const angle = (i / points) * Math.PI * 2;
    const r = radius + depth * Math.sin(waves * angle);
    return `${i ? 'L' : 'M'}${(r * Math.cos(angle)).toFixed(1)} ${(r * Math.sin(angle)).toFixed(1)}`;
  }).join('')}Z`;
}

const RINGS = [
  { path: ring(57, 8, 18), waves: 18 },
  { path: ring(41, 8, 14), waves: 14 },
  { path: ring(27, 5, 12), waves: 12 },
];
const COPIES = 4;

/** A wave running the width of the note, repeated with a shift for the woven bands beside the rosette. */
const WAVE = Array.from({ length: 104 }, (_, i) => `${i ? 'L' : 'M'}${(i * 4 - 36).toFixed(0)} ${(5 * Math.sin((i * 4 * Math.PI) / 32)).toFixed(1)}`).join('');

function Rosette() {
  return (
    <g fill="none" stroke={NOTE_INK} strokeWidth="0.6">
      {RINGS.flatMap(({ path, waves }) => Array.from({ length: COPIES }, (_, i) => (
        <path key={`${waves}-${i}`} d={path} transform={`rotate(${((360 / waves / COPIES) * i).toFixed(2)})`} />
      )))}
    </g>
  );
}

/**
 * The printing on the note, filling the card. The rosette sits in the middle, clear of the amount above it. `strip` is for Home's
 * short cards: a smaller rosette and no waves, which would run through the text there.
 */
export function NotePrint({ symbol, strip = false }: { symbol: string; strip?: boolean }) {
  return (
    <>
      <svg viewBox={strip ? '0 58 343 100' : '0 0 343 216'} preserveAspectRatio="xMidYMid slice" className="pointer-events-none absolute inset-0 size-full" aria-hidden>
        {strip ? null : (
          <g fill="none" stroke={NOTE_INK} strokeWidth="0.6" opacity="0.28">
            {[0, 1, 2, 3].map(i => <path key={i} d={WAVE} transform={`translate(${i * 8} 124)`} />)}
          </g>
        )}
        <g transform={strip ? 'translate(150 108) scale(.58)' : 'translate(171.5 124)'}>
          <circle r="66" fill={NOTE_PAPER} />
          <g opacity="0.55"><Rosette /></g>
          <text textAnchor="middle" y="6.5" fontSize="19" fontWeight="600" fill={NOTE_INK}>{symbol}</text>
        </g>
      </svg>
      <span className="pointer-events-none absolute inset-1.5 rounded-[16px] border" style={{ borderColor: `${NOTE_INK}55` }} aria-hidden />
    </>
  );
}
