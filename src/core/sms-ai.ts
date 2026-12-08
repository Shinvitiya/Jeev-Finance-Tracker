import type { Direction } from './types';

/** What Gemini is asked to pull out of a bank SMS, as a JSON schema for its structured-output mode. */
export const SMS_SCHEMA = {
  type: 'OBJECT',
  properties: {
    isTransaction: { type: 'BOOLEAN', description: 'true only when the message reports money that was spent, received, withdrawn, deposited or transferred' },
    bank: { type: 'STRING', description: 'The bank that sent it, like Commercial Bank or Sampath Bank' },
    direction: { type: 'STRING', enum: ['expense', 'income', 'transfer', 'refund'] },
    amount: { type: 'NUMBER', description: 'The transaction amount, not a balance' },
    currency: { type: 'STRING', description: 'ISO code such as LKR or USD' },
    merchant: { type: 'STRING', description: 'Who was paid or who paid, in plain words. Empty when the message does not say' },
    lastFour: { type: 'STRING', description: 'The last 4 digits of the card or account, or empty' },
    identifierKind: { type: 'STRING', enum: ['card', 'bank_account', 'none'] },
  },
  required: ['isTransaction'],
} as const;

export function smsPrompt(sender: string, body: string): string {
  return [
    'You read Sri Lankan bank SMS alerts. Extract the one transaction the message reports.',
    'Rules: ignore balances (Av.Bal, Available Balance). Rs and Rs. mean LKR. If the message is an OTP, a password, a promotion, a declined or cancelled attempt, or anything that is not a completed transaction, set isTransaction to false.',
    'Never invent values. Use an empty string for what the message does not say.',
    `Sender: ${sender || 'unknown'}`,
    `Message: ${body}`,
  ].join('\n');
}

export interface AiSms {
  bank: string;
  direction: Direction;
  amountMinor: number;
  currency: string;
  merchant: string;
  lastFour: string | null;
  identifierKind: 'card' | 'bank_account' | null;
}

const DIRECTIONS: Direction[] = ['expense', 'income', 'transfer', 'refund'];

/** Checks what Gemini returned. Anything missing or odd means "not a transaction", so a bad answer never creates one. */
export function parseAiSms(value: unknown): AiSms | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Record<string, unknown>;
  if (v.isTransaction !== true) return null;
  const amount = typeof v.amount === 'number' ? v.amount : NaN;
  const minor = Math.round(amount * 100);
  const direction = DIRECTIONS.find(d => d === v.direction);
  const currency = typeof v.currency === 'string' ? v.currency.trim().toUpperCase() : '';
  if (!direction || !Number.isSafeInteger(minor) || minor <= 0 || !/^[A-Z]{3}$/.test(currency)) return null;
  const lastFour = typeof v.lastFour === 'string' && /^\d{4}$/.test(v.lastFour.trim()) ? v.lastFour.trim() : null;
  const kind = v.identifierKind === 'card' || v.identifierKind === 'bank_account' ? v.identifierKind : null;
  return {
    bank: typeof v.bank === 'string' ? v.bank.trim().slice(0, 60) : '',
    direction, amountMinor: minor, currency,
    merchant: typeof v.merchant === 'string' ? v.merchant.trim().slice(0, 80) : '',
    lastFour, identifierKind: lastFour ? kind ?? 'card' : null,
  };
}

/** Expense categories Gemini may choose from, as the part after "system." in the category id. */
export const AI_CATEGORIES = [
  'groceries', 'dining', 'transport', 'fuel', 'shopping', 'electronics', 'clothing', 'home', 'pharmacy', 'healthcare', 'personal_care',
  'telecom', 'utilities', 'insurance', 'travel', 'education', 'subscriptions', 'entertainment', 'bnpl', 'fees', 'rent', 'other',
] as const;

export const TIDY_SCHEMA = {
  type: 'OBJECT',
  properties: {
    names: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          raw: { type: 'STRING' },
          // Written first so the model works out who the merchant is before it commits to a category.
          reasoning: { type: 'STRING', description: 'One short sentence: who this merchant most likely is for a person in Sri Lanka, and why that category fits' },
          clean: { type: 'STRING' },
          category: { type: 'STRING', enum: [...AI_CATEGORIES] },
          domain: { type: 'STRING', description: "The brand's main website host such as keellssuper.com, or empty when unsure" },
        },
        required: ['raw', 'reasoning', 'clean', 'category'],
      },
    },
  },
  required: ['names'],
} as const;

/** Guidance for working out who a merchant is. The person lives in Sri Lanka, so local meanings come before foreign ones. */
const TIDY_RULES = [
  'You are helping a person in Sri Lanka tidy the merchants on their own bank statement. Work out who each merchant most likely is, then name, categorise and find the website for it.',
  'How to decide:',
  '1. Think locally first. The person lives in Sri Lanka, so a name that is also a Sri Lankan business is that business. KOKO and MINTPAY are Sri Lankan buy now, pay later services (category bnpl), not shops. CARAVAN FRESH is a Sri Lankan pastry shop (dining). PICKME is a Sri Lankan ride and food app. DIALOG, MOBITEL and SLT are telecoms. KEELLS, CARGILLS and ARPICO are supermarkets.',
  '2. Use the person\'s own history, given below. If they pay for software and hosting, an ambiguous tech name is almost certainly a tech service. RAILWAY is the app hosting service, not a railway ticket, when they already pay for subscriptions or tech. Their past categories for similar merchants are strong evidence.',
  '3. Look at the clues in the text: a phone number with a foreign country code, a city like Stockholm or San Francisco, an amount in USD, or a name ending in .com or INC usually means an online service. Those are subscriptions (software, hosting, AI tools, streaming) far more often than they are shops or transport.',
  '4. Choose the category by what the money bought, not by the word the name resembles. Transport is for rides, parking, tolls and public transport. Hosting, domains, developer tools and AI are subscriptions. Instalment services are bnpl. Food from a bakery or cafe is dining.',
  '5. If, after thinking, you still cannot tell, use category "other" and an empty domain. Do not guess a website, and do not pick a category just to fill the field.',
  'Keep the clean name short: the brand only, no branch, city, area, phone number, reference code or legal suffix (PVT LTD, PLC, INC). Examples: "KEELLS SUPER - THIHARIYA THIHARIYA" -> Keells. "MINTPAY PVT LTD COLOMBO 06" -> Mintpay. "Spotify P486DFA1FE Stockholm" -> Spotify. "RAILWAY +14157077675 US" -> Railway.',
].join('\n');

export function tidyPrompt(merchants: string[], history = ''): string {
  return [
    TIDY_RULES,
    history ? `The person\'s own history of merchant -> category:\n${history}` : 'The person has no history yet, so lean on the Sri Lankan context.',
    'Return every input exactly once, with "raw" copied unchanged.',
    `Merchants: ${JSON.stringify(merchants)}`,
  ].join('\n\n');
}

export interface TidyResult {
  name: string;
  /** A category id such as "system.groceries", or null. */
  categoryId: string | null;
  domain: string | null;
}

/** A website host safe to hand to the logo service: letters, digits, dots and hyphens with a real top-level part. */
export function cleanDomain(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const host = value.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split(/[/?#]/)[0];
  return host.length <= 60 && /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/.test(host) ? host : null;
}

/** What Gemini returned for the names that were asked about, keeping only plausible values. */
export function parseTidy(value: unknown, asked: string[]): Record<string, TidyResult> {
  const out: Record<string, TidyResult> = {};
  const names = value && typeof value === 'object' ? (value as { names?: unknown }).names : null;
  if (!Array.isArray(names)) return out;
  for (const item of names) {
    if (!item || typeof item !== 'object') continue;
    const { raw, clean, category, domain } = item as { raw?: unknown; clean?: unknown; category?: unknown; domain?: unknown };
    if (typeof raw !== 'string' || typeof clean !== 'string' || !asked.includes(raw)) continue;
    const trimmed = clean.trim();
    const name = trimmed.length >= 2 && trimmed.length <= 40 ? trimmed : raw.trim();
    const categoryId = AI_CATEGORIES.find(c => c === category) && category !== 'other' ? `system.${category as string}` : null;
    out[raw] = { name, categoryId, domain: cleanDomain(domain) };
  }
  return out;
}

/** The lookup key for a raw merchant name, so spacing and case don't create duplicates. */
export function merchantKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, ' ');
}
