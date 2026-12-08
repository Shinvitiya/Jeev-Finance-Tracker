import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { bankAlertReviewStatus, matchAccount } from '@/core/account-match';
import { matchMerchant } from '@/core/merchants';
import { parsePreviewBankMessage } from '@/core/sms-preview';
import { isBankNoise, isKnownBankSender, parseWithoutSender, smsFingerprintKey, smsOccurredAt } from '@/core/sms-ingest';
import type { AccountRow } from '@/core/types';
import { after } from 'next/server';
import { cachedMerchant, looksFinancial, readWithAi, readWithTemplates, savedGeminiKey, tidyAfterImport } from './sms-learning';
import { db, schema } from './index';

const MAX_BODY = 1000;

/** Only this hash is stored, so a leaked database can't be used to post SMS. The token itself is long and random. */
function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** A new token for the iOS Shortcut. The caller shows it once; it can't be read back later. */
export async function createSmsToken(userId: string, label: string | null): Promise<{ id: string; token: string }> {
  const token = `jv_${randomBytes(32).toString('base64url')}`;
  const id = randomUUID();
  await db.insert(schema.smsTokens).values({ user_id: userId, id, token_hash: hashToken(token), label });
  return { id, token };
}

export async function listSmsTokens(userId: string) {
  return db.select({
    id: schema.smsTokens.id, label: schema.smsTokens.label,
    created_at: schema.smsTokens.created_at, last_used_at: schema.smsTokens.last_used_at,
  }).from(schema.smsTokens)
    .where(and(eq(schema.smsTokens.user_id, userId), isNull(schema.smsTokens.revoked_at)))
    .orderBy(desc(schema.smsTokens.created_at));
}

export async function revokeSmsToken(userId: string, id: string): Promise<void> {
  await db.update(schema.smsTokens).set({ revoked_at: new Date().toISOString() })
    .where(and(eq(schema.smsTokens.user_id, userId), eq(schema.smsTokens.id, id), isNull(schema.smsTokens.revoked_at)));
}

/** The user a token belongs to, or null when it is unknown or revoked. */
export async function userForSmsToken(token: string): Promise<string | null> {
  const [row] = await db.select({ user_id: schema.smsTokens.user_id, id: schema.smsTokens.id }).from(schema.smsTokens)
    .where(and(eq(schema.smsTokens.token_hash, hashToken(token)), isNull(schema.smsTokens.revoked_at))).limit(1);
  if (!row) return null;
  await db.update(schema.smsTokens).set({ last_used_at: new Date().toISOString() })
    .where(and(eq(schema.smsTokens.user_id, row.user_id), eq(schema.smsTokens.id, row.id)));
  return row.user_id;
}

export type IngestOutcome =
  | { result: 'imported' | 'review'; merchant: string; amount_minor: number; currency: string }
  | { result: 'duplicate' | 'ignored' | 'unreadable' };

/**
 * Turns one bank SMS into a transaction for the user. A message that isn't a bank alert is ignored. One from a bank's sender
 * that the parser can't read is kept in the inbox so the parser can learn it. A transaction is `confirmed` only when it
 * matches a known template and one of the user's accounts; anything else goes to review.
 */
export async function ingestSms(userId: string, input: { sender: string; body: string; receivedAt: Date }, options: { recordUnreadable?: boolean } = {}): Promise<IngestOutcome> {
  const body = input.body.trim().slice(0, MAX_BODY);
  // The Shortcut can't always pass the sender. With none, only Commercial Bank's exact formats are read, and always for review.
  let parsed = parsePreviewBankMessage(body, input.sender) ?? (input.sender.trim() === '' ? parseWithoutSender(body) : null);
  // A format Jeev doesn't know: try what the person taught it, then Gemini if they gave a key. Both are always for review.
  const apiKey = await savedGeminiKey(userId);
  if (!parsed && !isBankNoise(body)) {
    parsed = await readWithTemplates(userId, body);
    if (!parsed && apiKey && looksFinancial(body)) parsed = await readWithAi(apiKey, input.sender, body);
  }
  if (!parsed) {
    if (!isKnownBankSender(input.sender) || isBankNoise(body)) return { result: 'ignored' };
    if (options.recordUnreadable !== false) {
      await db.insert(schema.smsInbox).values({
        user_id: userId, id: randomUUID(), sender: input.sender.slice(0, 64), body,
        received_at: input.receivedAt.toISOString(), status: 'unparsed',
      });
    }
    return { result: 'unreadable' };
  }

  const occurredAt = smsOccurredAt(body, input.receivedAt);
  const accountRows = await db.select().from(schema.accounts)
    .where(and(eq(schema.accounts.user_id, userId), isNull(schema.accounts.deleted_at)));
  const accountList = accountRows as unknown as AccountRow[];
  // A taught or AI-read alert doesn't say whether its digits are a card or an account, so try both.
  const account = matchAccount(accountList, parsed)
    ?? (parsed.lastFour && parsed.identifierKind === 'card' ? matchAccount(accountList, { ...parsed, identifierKind: 'bank_account' }) : null);
  const reviewStatus = bankAlertReviewStatus(parsed, account);
  const now = new Date().toISOString();
  // The fingerprint uses the name as the bank sent it, so a resend matches whatever the tidied name becomes.
  const cached = await cachedMerchant(userId, parsed.merchant);
  const cachedName = cached?.name ?? null;
  const shownMerchant = cachedName ?? parsed.merchant;
  const fingerprint = createHash('sha256').update(smsFingerprintKey({ ...parsed, occurredAt })).digest('hex');

  // Money between the person's own accounts: an ATM withdrawal goes to their Cash account, a card payment goes to the card.
  const cash = parsed.transfer ? (accountRows as unknown as AccountRow[]).find(a => a.type === 'cash' && !a.is_archived) ?? null : null;
  const [fromId, toId] = parsed.transfer === 'cash_out' ? [account?.id ?? null, cash?.id ?? null]
    : parsed.transfer === 'card_cash_deposit' ? [cash?.id ?? null, account?.id ?? null]
    : parsed.transfer === 'card_payment' ? [null, account?.id ?? null]
    : [account?.id ?? null, null];

  const inserted = await db.insert(schema.transactions).values({
    user_id: userId, id: randomUUID(), account_id: fromId, transfer_account_id: toId,
    amount_minor: parsed.amountMinor, currency: parsed.currency, direction: parsed.direction, merchant: shownMerchant,
    description: shownMerchant === parsed.merchant ? null : parsed.merchant,
    category_id: parsed.direction === 'transfer' ? null : (cached?.locked ? cached.categoryId : null) ?? (matchMerchant(shownMerchant) ?? matchMerchant(parsed.merchant))?.categoryId ?? cached?.categoryId ?? null,
    occurred_at: occurredAt.toISOString(), created_at: now, updated_at: now,
    source: 'sms', fingerprint, review_status: reviewStatus, bank_name: parsed.bank,
  }).onConflictDoNothing().returning({ id: schema.transactions.id });

  if (inserted.length === 0) return { result: 'duplicate' };
  // A merchant not seen before is tidied once the reply has gone, so the Shortcut isn't kept waiting for Gemini.
  if (apiKey && !cachedName && parsed.direction !== 'transfer') {
    try { after(() => tidyAfterImport(userId, apiKey, inserted[0].id, parsed.merchant)); } catch { /* not in a request: leave the name as the bank sent it */ }
  }
  return { result: reviewStatus === 'confirmed' ? 'imported' : 'review', merchant: parsed.merchant, amount_minor: parsed.amountMinor, currency: parsed.currency };
}
