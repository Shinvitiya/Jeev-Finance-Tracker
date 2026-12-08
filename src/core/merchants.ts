import { MERCHANT_DIRECTORY } from './merchant-directory';

export interface MerchantEntry {
  /** Clean display name, e.g. "Cargills Food City". */
  name: string;
  /** Upper-case text looked for in the raw merchant string, matched as whole words. */
  patterns: string[];
  /** Website used to fetch the merchant's icon, or null when unknown. */
  domain: string | null;
  categoryId: string;
}

/** Upper-cases and turns punctuation into spaces so "KEELLS SUPER-NAWALA" reads as words. */
function normalize(text: string): string {
  return ` ${text.toUpperCase().replace(/[^A-Z0-9&']+/g, ' ').trim()} `;
}

function buildIndex(directory: readonly MerchantEntry[]) {
  return directory
    .flatMap(entry => [...new Set([...entry.patterns, entry.name.toUpperCase()])].map(pattern => ({ key: normalize(pattern), entry })))
    .sort((a, b) => b.key.length - a.key.length);
}

const DEFAULT_INDEX = buildIndex(MERCHANT_DIRECTORY);

/**
 * Finds the directory entry for a raw merchant string (from an SMS or typed by hand).
 * Patterns match whole words only, and the longest match wins, so "PICKME FOOD" beats "PICKME".
 */
export function matchMerchant(raw: string, directory: readonly MerchantEntry[] = MERCHANT_DIRECTORY): MerchantEntry | null {
  const text = normalize(raw);
  if (text.trim() === '') return null;
  const index = directory === MERCHANT_DIRECTORY ? DEFAULT_INDEX : buildIndex(directory);
  return index.find(({ key }) => text.includes(key))?.entry ?? null;
}

/** Every domain in the directory. The logo route only fetches these, so it can't be used as an open proxy. */
export const MERCHANT_DOMAINS: ReadonlySet<string> = new Set(MERCHANT_DIRECTORY.flatMap(e => (e.domain ? [e.domain] : [])));
