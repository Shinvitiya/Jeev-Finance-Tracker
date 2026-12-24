'use client';

import Image from 'next/image';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { bankDomain } from '@/core/bank-names';
import { CARD_NETWORKS, type CardNetwork } from '@/core/card-networks';
import { matchMerchant } from '@/core/merchants';
import type { CategoryRow } from '@/core/types';
import { NOTE_PAPER } from './banknote';
import { CategoryIcon } from './category-icon';

/**
 * The logo image files in public/banks/ are optional: the open-source repository does not include them, and a copy that
 * has them says so at build time (see next.config.ts). Without them the app falls back to runtime icons and text.
 */
const HAS_BUNDLED_LOGOS = process.env.NEXT_PUBLIC_BUNDLED_LOGOS === '1';

/** Logos bundled with the app look better than favicons, so they win when present. */
const BUNDLED_BANK_LOGOS: Record<string, string> = HAS_BUNDLED_LOGOS ? {
  'Commercial Bank': '/banks/combank-icon.png',
  'Hatton National Bank': '/banks/hnb.png',
} : {};

/** Domains whose icon failed to load this session, so other rows skip straight to the fallback. */
const failed = new Set<string>();

/**
 * False while the page is rendered on the server and during hydration, true afterwards. Logo images are only drawn once it
 * is true: an image that fails before React attaches its error handler would never be reported, and so never replaced.
 */
function useHydrated(): boolean {
  return useSyncExternalStore(() => () => {}, () => true, () => false);
}

/**
 * A site icon on a white tile (most favicons assume a light page). `fallback` shows while the icon loads
 * and stays if it fails, so rows never flash an empty box.
 */
function SiteIcon({ src, size, alt, fallback, crop = true, onFail }: { src: string | null; size: number; alt: string; fallback: React.ReactNode; crop?: boolean; onFail?: () => void }) {
  const [state, setState] = useState<'loading' | 'loaded' | 'failed'>(() => (!src || failed.has(src) ? 'failed' : 'loading'));
  const hydrated = useHydrated();
  if (!src || state === 'failed') return <>{fallback}</>;
  return (
    <span className="relative inline-flex shrink-0" style={{ width: size, height: size }}>
      {state === 'loading' ? fallback : null}
      <span className={`absolute inset-0 overflow-hidden rounded-lg bg-white transition-opacity duration-200 ${state === 'loaded' ? 'opacity-100' : 'opacity-0'}`}>
        {hydrated ? <Image
          src={src}
          alt={alt}
          width={size}
          height={size}
          unoptimized
          className={crop ? 'size-full scale-[1.15] object-cover' : 'size-full object-contain'}
          onLoad={() => setState('loaded')}
          onError={() => { failed.add(src); setState('failed'); onFail?.(); }}
        /> : null}
      </span>
    </span>
  );
}

/**
 * An image file from public/banks/. These files are optional, so if one is missing this shows `fallback` instead of a
 * broken image, and remembers that for the session so other rows skip straight to it.
 */
function FileImage({ src, alt, width, height, className, style, fallback, backing = false }: {
  src: string; alt: string; width: number; height: number; className?: string; style?: React.CSSProperties; fallback: React.ReactNode;
  /** Put a white backing behind the image (for dark artwork on a dark card). It goes away with the image. */
  backing?: boolean;
}) {
  const [badSrc, setBadSrc] = useState<string | null>(null);
  const hydrated = useHydrated();
  if (!hydrated || badSrc === src || failed.has(src)) return <>{fallback}</>;
  const image = <Image src={src} alt={alt} width={width} height={height} unoptimized className={className} style={style} onError={() => { failed.add(src); setBadSrc(src); }} />;
  return backing ? <span className="rounded-lg bg-white px-1.5 py-1">{image}</span> : image;
}

/** Websites Gemini found for merchants the directory doesn't know, loaded once per session. */
let learned: Promise<Record<string, string>> | null = null;
export function resetLearnedDomains(): void { learned = null; }
function learnedDomains(): Promise<Record<string, string>> {
  learned ??= fetch('/api/merchants/logos').then(r => (r.ok ? r.json() : {})).catch(() => ({}));
  return learned;
}

/** The merchant's logo when the built-in directory or Gemini knows its site, otherwise its category icon. */
export function MerchantLogo({ merchant, category, size = 28 }: { merchant: string; category?: CategoryRow | null; size?: number }) {
  const [extra, setExtra] = useState<string | null>(null);
  const known = matchMerchant(merchant)?.domain ?? null;
  useEffect(() => {
    let live = true;
    learnedDomains().then(map => { if (live) setExtra(map[merchant.trim().toLowerCase().replace(/\s+/g, ' ')] ?? null); });
    return () => { live = false; };
  }, [merchant]);
  // A website the person or Gemini set for this merchant beats the built-in directory's.
  const domain = extra ?? known;
  return <SiteIcon key={domain} src={domain ? `/api/logo/${domain}` : null} size={size} alt="" fallback={<CategoryIcon category={category} size={size} />} />;
}

export function BankLogo({ bankName, size = 28 }: { bankName: string | null; size?: number }) {
  const [, retry] = useState(0);
  // A bundled file that turned out to be missing is skipped, and the bank's website icon is used instead.
  const file = bankName ? BUNDLED_BANK_LOGOS[bankName] : undefined;
  const bundled = file && !failed.has(file) ? file : undefined;
  const domain = bankDomain(bankName);
  const src = bundled ?? (domain ? `/api/logo/${domain}` : null);
  const initial = (
    <span className="inline-flex shrink-0 items-center justify-center rounded-lg bg-surface-alt text-xs font-medium text-muted" style={{ width: size, height: size }} aria-hidden>
      {(bankName ?? 'Cash').slice(0, 1)}
    </span>
  );
  // Bundled logos are already framed correctly; only favicons need trimming of their built-in margins.
  return <SiteIcon key={src} src={src} size={size} alt={bankName ?? ''} fallback={initial} crop={!bundled} onFail={() => retry(n => n + 1)} />;
}

/**
 * Card scheme logos, all official artwork (Visa and Mastercard bundled earlier, the rest from Wikimedia). Heights differ
 * so each looks about the same size: square badges need more height than long wordmarks.
 */
const NETWORK_MARKS: Record<CardNetwork, { src: string; height: number; darkArtwork?: boolean; /** Drawn in white on a dark card, as the network prints it. */ whiteOnDark?: boolean }> = {
  visa: { src: '/banks/visa.svg', height: 24, whiteOnDark: true },
  mastercard: { src: '/banks/mastercard.svg', height: 24 },
  amex: { src: '/banks/networks/amex.svg', height: 34 },
  unionpay: { src: '/banks/networks/unionpay.svg', height: 28 },
  lankapay: { src: '/banks/networks/lankapay.png', height: 32 },
  jcb: { src: '/banks/networks/jcb.svg', height: 28 },
  diners: { src: '/banks/networks/diners.svg', height: 20, darkArtwork: true },
  discover: { src: '/banks/networks/discover.svg', height: 14, darkArtwork: true },
};

function networkLabel(network: CardNetwork): string {
  return CARD_NETWORKS.find(n => n.id === network)?.label ?? network;
}

/**
 * The card scheme mark printed in the corner of a card. Logos drawn in dark ink get a white backing on dark card
 * faces, so they stay readable.
 */
export function CardNetworkMark({ network, dark = false }: { network: CardNetwork | null | undefined; dark?: boolean }) {
  if (!network) return null;
  // Text stands in whenever the logo file is absent (the folder is optional, and so is each file in it).
  const text = <span className={`text-sm font-medium ${dark ? 'text-white/85' : 'text-black/70'}`}>{networkLabel(network)}</span>;
  if (!HAS_BUNDLED_LOGOS) return text;
  const mark = NETWORK_MARKS[network];
  return <FileImage src={mark.src} alt={networkLabel(network)} width={mark.height * 4} height={mark.height} className={`w-auto max-w-[96px] object-contain ${dark && mark.whiteOnDark ? 'brightness-0 invert' : ''}`} style={{ height: mark.height }}
    backing={dark && mark.darkArtwork} fallback={text} />;
}

/** A small white tile with the network's logo, like the scheme sticker on a card, for pickers on dark surfaces. */
export function CardNetworkBadge({ network }: { network: CardNetwork }) {
  const abbreviation = <span className="text-[8px] font-bold leading-none text-black/70">{networkLabel(network).slice(0, 4).toUpperCase()}</span>;
  return (
    <span className="inline-flex h-[22px] w-[34px] shrink-0 items-center justify-center rounded-[4px] bg-white p-[3px]" aria-hidden>
      {HAS_BUNDLED_LOGOS
        ? <FileImage src={NETWORK_MARKS[network].src} alt="" width={28} height={16} className="size-full object-contain" fallback={abbreviation} />
        : abbreviation}
    </span>
  );
}

/** Full bank logos (wordmarks) from Wikipedia/Wikimedia Commons, trimmed to their edges. Keys match `BANKS` names. */
const BANK_WORDMARKS: Record<string, string> = !HAS_BUNDLED_LOGOS ? {} : {
  'Commercial Bank': '/banks/wordmarks/combank.svg',
  'Sampath Bank': '/banks/wordmarks/sampath.png',
  'Hatton National Bank': '/banks/wordmarks/hnb-new.png',
  'Bank of Ceylon': '/banks/wordmarks/boc.svg',
  "People's Bank": '/banks/wordmarks/peoples.png',
  'Seylan Bank': '/banks/wordmarks/seylan.png',
  'Nations Trust Bank': '/banks/wordmarks/ntb.png',
  'National Savings Bank': '/banks/wordmarks/nsb.png',
  'DFCC Bank': '/banks/wordmarks/dfcc.svg',
  'Pan Asia Bank': '/banks/wordmarks/panasia.jpg',
  'Union Bank': '/banks/wordmarks/unionbank.png',
  'Cargills Bank': '/banks/wordmarks/cargillsbank.png',
  'SDB Bank': '/banks/wordmarks/sanasa.jpg',
  'HSBC': '/banks/wordmarks/hsbc.svg',
  'Standard Chartered': '/banks/wordmarks/standardchartered.svg',
};

export interface CardTheme { background: string; dark: boolean; /** The colour of the shapes printed on the card. */ print: string }

/** Each bank's own colour, for the shapes printed on its card. */
const BANK_PRINT: Record<string, string> = {
  'Sampath Bank': '#f07814', 'Hatton National Bank': '#28a0dc', 'Bank of Ceylon': '#f0b310', "People's Bank": '#a01420', 'Seylan Bank': '#dc1414',
  'Nations Trust Bank': '#0078c8', 'National Savings Bank': '#a06400', 'DFCC Bank': '#ed1d24', 'Pan Asia Bank': '#dc1414', 'Union Bank': '#003c78',
  'Cargills Bank': '#f06414', 'SDB Bank': '#0078c8', 'HSBC': '#db0011', 'Standard Chartered': '#0473ea',
};

/**
 * Card face colours. Most bank logos are dark artwork made for white, so cards default to a light pearl face printed in the
 * bank's colour; Commercial Bank's logo is white-on-blue and sits on its brand blue. Cash is note paper.
 */
export function bankCardTheme(bankName: string | null): CardTheme {
  if (!bankName) return { background: NOTE_PAPER, dark: false, print: '#8a8778' }; // cash is drawn as a banknote
  if (bankName === 'Commercial Bank') return { background: '#0a4fb3', dark: true, print: '#5da0ff' };
  return { background: '#f4f3ef', dark: false, print: BANK_PRINT[bankName] ?? '#8a8778' };
}

/** The bank's full logo for a card face, or its icon and name when no wordmark is bundled. */
export function BankWordmark({ bankName, dark }: { bankName: string | null; dark: boolean }) {
  const src = bankName ? BANK_WORDMARKS[bankName] : undefined;
  const nameAndIcon = (
    <span className={`flex min-w-0 items-center gap-2 text-base font-medium ${dark ? 'text-white' : 'text-[#111]'}`}>
      {bankName ? <BankLogo bankName={bankName} size={28} /> : null}
      <span className="truncate">{bankName ?? 'Cash'}</span>
    </span>
  );
  if (!src) return nameAndIcon;
  return <FileImage src={src} alt={bankName ?? ''} width={180} height={40} className={`h-8 w-auto max-w-[55%] object-contain object-left ${dark ? '' : 'mix-blend-multiply'}`} fallback={nameAndIcon} />;
}
