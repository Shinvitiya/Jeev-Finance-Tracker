import { BANKS } from './bank-names';
import { KNOWN_TEMPLATES, parsePreviewBankMessage, type PreviewBankTransaction } from './sms-preview';
import type { Direction } from './types';

/**
 * For a message that arrives with no sender, as the iPhone Shortcut can't pass it on. It is read only when it matches one of a
 * bank's exact alert formats, which are specific enough to recognise without the sender. Without a trusted sender nothing is
 * auto-confirmed, so the person always reviews it. Any other message returns null.
 */
export function parseWithoutSender(message: string): PreviewBankTransaction | null {
  const text = message.trim();
  for (const [sender, templates] of Object.entries(KNOWN_TEMPLATES)) {
    if (!templates.some(template => template.test(text))) continue;
    const parsed = parsePreviewBankMessage(text, sender);
    if (parsed) return { ...parsed, autoConfirmEligible: false };
  }
  // HNB's card alert names itself in its header and needs no sender.
  const hnb = parsePreviewBankMessage(text);
  return hnb && hnb.bank === 'Hatton National Bank' ? { ...hnb, autoConfirmEligible: false } : null;
}

/**
 * Messages from a bank that never carry a transaction: codes, passwords, declined or cancelled attempts, and welcome notices.
 * These are dropped rather than kept for the parser to learn, since there is nothing to learn from them.
 */
export function isBankNoise(message: string): boolean {
  return /\b(?:OTP|verification code|verify|temporary password|one[ -]?time|PIN)\b|\bcode\s+\d{4,}|card was declined|HAS BEEN CANCELLED|Welcome to|activation request|system upgrade|monthly average balance|temporarily deactivated|User Credentials Change|Change Username/i.test(message)
    || /\bLKR\s*0\.00\b/.test(message);
}

/** Sri Lanka has no daylight saving, so its offset from UTC is fixed. */
const SRI_LANKA_OFFSET = '+05:30';
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
/** A time inside the message that is further than this from when it arrived is treated as wrong. */
const MAX_CLOCK_GAP_MS = 36 * 60 * 60 * 1000;
const BUCKET_MS = 10 * 60 * 1000;

function sriLankaTime(year: number, month: number, day: number, hour12: number, minute: number, second: number, pm: boolean): Date | null {
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour12 < 1 || hour12 > 12 || minute > 59 || second > 59) return null;
  const hour = (hour12 % 12) + (pm ? 12 : 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  const date = new Date(`${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}:${pad(second)}${SRI_LANKA_OFFSET}`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** The time printed in the message, for the formats the known bank templates use. Null when there isn't one. */
function timeInMessage(message: string): Date | null {
  // HNB: (01-Jan-2026 07:18:49 PM)
  const hnb = /\((\d{1,2})-([A-Za-z]{3})-(\d{4})\s+(\d{1,2}):(\d{2}):(\d{2})\s*(AM|PM)\)/i.exec(message);
  if (hnb) {
    const month = MONTHS.indexOf(hnb[2].toLowerCase()) + 1;
    return month ? sriLankaTime(Number(hnb[3]), month, Number(hnb[1]), Number(hnb[4]), Number(hnb[5]), Number(hnb[6]), /pm/i.test(hnb[7])) : null;
  }
  // Commercial Bank card purchase: on 01/01/26 10:48 AM (day first)
  const combank = /\bon\s+(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})\s+(\d{1,2}):(\d{2})\s*(AM|PM)\b/i.exec(message);
  if (combank) {
    const year = combank[3].length === 2 ? 2000 + Number(combank[3]) : Number(combank[3]);
    return sriLankaTime(year, Number(combank[2]), Number(combank[1]), Number(combank[4]), Number(combank[5]), 0, /pm/i.test(combank[6]));
  }
  return null;
}

/**
 * When the transaction happened: the time printed in the SMS if it has one, otherwise when the SMS arrived. A printed time
 * far from the arrival time (a misread date) is ignored, since the arrival time is always close.
 */
export function smsOccurredAt(message: string, receivedAt: Date): Date {
  const printed = timeInMessage(message);
  return printed && Math.abs(printed.getTime() - receivedAt.getTime()) <= MAX_CLOCK_GAP_MS ? printed : receivedAt;
}

export interface FingerprintParts {
  bank: string;
  lastFour: string | null;
  amountMinor: number;
  direction: Direction;
  merchant: string;
  occurredAt: Date;
}

/**
 * Text that is the same for the same bank alert however many times it is delivered, and different for different alerts.
 * Two purchases of the same amount at the same place are told apart by being more than 10 minutes apart. Hash it before storing.
 */
export function smsFingerprintKey(parts: FingerprintParts): string {
  const bucket = Math.floor(parts.occurredAt.getTime() / BUCKET_MS);
  return [parts.bank, parts.lastFour ?? '', parts.amountMinor, parts.direction, parts.merchant.trim().toLowerCase().replace(/\s+/g, ' '), bucket].join('|');
}

/** True when the sender name is one of the banks' SMS sender names, like COMBANK or HNB. */
export function isKnownBankSender(sender: string | null | undefined): boolean {
  const key = (sender ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return !!key && BANKS.some(bank => bank.aliases.some(alias => alias === key));
}
