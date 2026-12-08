import { randomUUID } from 'node:crypto';
import { and, desc, eq, gt, isNull, sql } from 'drizzle-orm';
import { matchMerchant } from '@/core/merchants';
import { merchantKey, parseAiSms, parseTidy, SMS_SCHEMA, smsPrompt, TIDY_SCHEMA, tidyPrompt, type AiSms, type TidyResult } from '@/core/sms-ai';
import type { PreviewBankTransaction } from '@/core/sms-preview';
import { buildTemplate, matchTemplate } from '@/core/sms-templates';
import type { Direction } from '@/core/types';
import { askGemini, geminiKeyFor } from './gemini';
import { db, schema } from './index';

/** Names that are already as short as they can be, so there is nothing to tidy. */
const GENERIC_MERCHANTS = new Set(['Bank transfer received', 'Cash deposit', 'ATM withdrawal', 'Credit card payment', 'Bank transaction', 'Cash withdrawal', 'Bank credit', 'Bank credit (SLIPS)', 'Bank debit']);

export async function savedGeminiKey(userId: string): Promise<string | null> {
  try { return await geminiKeyFor(userId); } catch { return null; }
}

/** A message that mentions an amount of money, so it is worth asking Gemini about. Everything else is left alone. */
export function looksFinancial(body: string): boolean {
  return /\b(?:LKR|Rs\.?|USD|EUR|GBP|SGD|AUD)\s*[0-9]/i.test(body);
}

/** Alerts in a format the person taught Jeev. Always for review, since the format is the person's own. */
export async function readWithTemplates(userId: string, body: string): Promise<PreviewBankTransaction | null> {
  const templates = await db.select().from(schema.smsTemplates)
    .where(and(eq(schema.smsTemplates.user_id, userId), isNull(schema.smsTemplates.deleted_at)));
  for (const template of templates) {
    const match = matchTemplate(template.pattern, body);
    if (!match) continue;
    const amountMinor = Math.round(parseFloat(match.amount.replace(/,/g, '')) * 100);
    if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) continue;
    return {
      bank: template.bank, amountMinor, currency: template.currency, direction: template.direction as Direction,
      merchant: match.merchant || 'Bank transaction', identifierKind: match.lastFour ? 'card' : null, lastFour: match.lastFour,
      autoConfirmEligible: false,
    };
  }
  return null;
}

export async function askAboutSms(apiKey: string, sender: string, body: string): Promise<AiSms | null> {
  try {
    return parseAiSms(await askGemini(apiKey, smsPrompt(sender, body), SMS_SCHEMA));
  } catch {
    return null;
  }
}

/** A message Gemini read. It is always for review: a model's reading is never trusted to confirm money on its own. */
export async function readWithAi(apiKey: string, sender: string, body: string): Promise<PreviewBankTransaction | null> {
  const ai = await askAboutSms(apiKey, sender, body);
  if (!ai) return null;
  return {
    bank: ai.bank || 'Unknown bank', amountMinor: ai.amountMinor, currency: ai.currency, direction: ai.direction,
    merchant: ai.merchant || 'Bank transaction', identifierKind: ai.identifierKind, lastFour: ai.lastFour, autoConfirmEligible: false,
  };
}

/** Gemini's answers for these names. `error` says why it failed, so a failed batch is never mistaken for "nothing to change". */
async function askTidy(apiKey: string, raws: string[], history: string, timeoutMs = 8_000): Promise<{ names: Record<string, TidyResult>; error: string | null }> {
  try {
    return { names: parseTidy(await askGemini(apiKey, tidyPrompt(raws, history), TIDY_SCHEMA, timeoutMs), raws), error: null };
  } catch (error) {
    return { names: {}, error: error instanceof Error ? error.message : 'Gemini failed' };
  }
}

export interface MerchantInfo { name: string; categoryId: string | null; domain: string | null; /** Set by the person, so it beats the directory. */ locked: boolean }

/** What Jeev has saved about a merchant, or null. A database read only, so it never slows an import down. */
export async function cachedMerchant(userId: string, raw: string): Promise<MerchantInfo | null> {
  if (GENERIC_MERCHANTS.has(raw)) return { name: raw, categoryId: null, domain: null, locked: false };
  const [saved] = await db.select({ name: schema.merchantAliases.clean_name, categoryId: schema.merchantAliases.category_id, domain: schema.merchantAliases.domain, locked: schema.merchantAliases.locked })
    .from(schema.merchantAliases)
    .where(and(eq(schema.merchantAliases.user_id, userId), eq(schema.merchantAliases.raw_key, merchantKey(raw)))).limit(1);
  return saved ?? null;
}

/** Bump when the tidy rules improve, so answers given under older rules are asked about again. */
const TIDY_VERSION = 2;

/** The built-in directory's answer for a merchant. It is written by hand, so it is trusted over Gemini. */
function fromDirectory(raw: string): TidyResult | null {
  const entry = matchMerchant(raw);
  return entry ? { name: entry.name, categoryId: entry.categoryId, domain: entry.domain } : null;
}

/** What the person has already categorised, as evidence for Gemini: "Keells: groceries" for their most frequent merchants. */
async function historyFor(userId: string): Promise<string> {
  const rows = await db.select({ merchant: schema.transactions.merchant, category: schema.transactions.category_id, n: sql<number>`count(*)::int` })
    .from(schema.transactions)
    .where(and(eq(schema.transactions.user_id, userId), isNull(schema.transactions.deleted_at), eq(schema.transactions.direction, 'expense'), sql`${schema.transactions.category_id} is not null`))
    .groupBy(schema.transactions.merchant, schema.transactions.category_id)
    .orderBy(desc(sql`count(*)`)).limit(40);
  return rows.map(r => `${r.merchant}: ${r.category?.replace('system.', '')}`).join('\n');
}

async function saveAlias(userId: string, raw: string, tidy: TidyResult): Promise<void> {
  await db.insert(schema.merchantAliases)
    .values({ user_id: userId, raw_key: merchantKey(raw), clean_name: tidy.name, category_id: tidy.categoryId, domain: tidy.domain, version: TIDY_VERSION })
    .onConflictDoUpdate({ target: [schema.merchantAliases.user_id, schema.merchantAliases.raw_key], set: { clean_name: tidy.name, category_id: tidy.categoryId, domain: tidy.domain, version: TIDY_VERSION },
      // A correction the person made is never overwritten by the directory or Gemini.
      setWhere: eq(schema.merchantAliases.locked, false) });
}

/**
 * Asks Gemini for a merchant's short name, category and website after the import has already replied, then updates the
 * transaction. The SMS is saved at once under the bank's own name, so Gemini's speed never holds up the iPhone Shortcut.
 */
export async function tidyAfterImport(userId: string, apiKey: string, transactionId: string, raw: string): Promise<void> {
  const tidy = fromDirectory(raw) ?? (await askTidy(apiKey, [raw], await historyFor(userId))).names[raw];
  if (!tidy) return;
  await saveAlias(userId, raw, tidy);
  const now = new Date().toISOString();
  const rev = sql`nextval('sync_rev')`;
  const where = (extra: ReturnType<typeof isNull>) => and(eq(schema.transactions.user_id, userId), eq(schema.transactions.id, transactionId), extra);
  if (tidy.name !== raw) {
    await db.update(schema.transactions).set({ merchant: tidy.name, description: raw, updated_at: now, rev }).where(where(isNull(schema.transactions.description)));
  }
  // Only fills a category nobody chose: the directory's or the person's own choice always wins.
  if (tidy.categoryId) {
    await db.update(schema.transactions).set({ category_id: tidy.categoryId, updated_at: now, rev }).where(where(isNull(schema.transactions.category_id)));
  }
}

export interface TidyReport { changed: number; checked: number; failed: number; error: string | null; tidiedAt: string | null }

const BATCH = 15;
const PARALLEL = 3;

/** When merchants were last tidied, or null if never. */
export async function lastTidiedAt(userId: string): Promise<string | null> {
  const [row] = await db.select({ at: schema.userSettings.merchants_tidied_at }).from(schema.userSettings).where(eq(schema.userSettings.user_id, userId)).limit(1);
  return row?.at ?? null;
}

/**
 * Tidies merchant names, fills in missing categories and finds websites. Only SMS transactions that changed since the last
 * tidy are looked at, so it gets cheaper each time. The original name is kept in `description`, and changed rows get a new
 * `rev` so the phone picks them up on its next sync. The time only moves forward when every name was answered, so a failed
 * run is picked up again next time.
 */
export async function tidyExistingMerchants(userId: string, apiKey: string): Promise<TidyReport> {
  const [settings] = await db.select({ rev: schema.userSettings.merchants_tidied_rev }).from(schema.userSettings).where(eq(schema.userSettings.user_id, userId)).limit(1);
  const since = settings?.rev ?? 0;
  const [{ top }] = await db.select({ top: sql<number>`coalesce(max(${schema.transactions.rev}), 0)::bigint` }).from(schema.transactions).where(eq(schema.transactions.user_id, userId));
  const rows = await db.select({ id: schema.transactions.id, merchant: schema.transactions.merchant, description: schema.transactions.description, categoryId: schema.transactions.category_id, direction: schema.transactions.direction })
    .from(schema.transactions)
    .where(and(eq(schema.transactions.user_id, userId), isNull(schema.transactions.deleted_at), eq(schema.transactions.source, 'sms'), gt(schema.transactions.rev, since)));
  const known = await db.select().from(schema.merchantAliases).where(eq(schema.merchantAliases.user_id, userId));
  const aliases = new Map<string, TidyResult>(known.map(k => [k.raw_key, { name: k.clean_name, categoryId: k.category_id, domain: k.domain }]));
  const stale = new Set(known.filter(k => k.version < TIDY_VERSION).map(k => k.raw_key));
  const locked = new Set(known.filter(k => k.locked).map(k => k.raw_key));
  // What each name was filed under before this run, so a wrong earlier choice can be corrected without touching the person's own.
  const earlier = new Map(known.map(k => [k.raw_key, k.category_id]));
  // A row already renamed keeps its original name in `description`, which is what the alias is keyed by.
  const rawOf = (r: { merchant: string; description: string | null }) => r.description ?? r.merchant;
  const needsAsking = (raw: string) => {
    const key = merchantKey(raw);
    if (locked.has(key)) return false;
    const alias = aliases.get(key);
    const dir = fromDirectory(raw);
    // Asked again when: new, answered under older rules, answered with nothing useful, or the directory disagrees.
    return !alias || stale.has(key) || (!alias.categoryId && !alias.domain) || (!!dir && dir.categoryId !== alias.categoryId);
  };
  const unknown = [...new Set(rows.filter(r => r.direction !== 'transfer').map(rawOf).filter(m => !GENERIC_MERCHANTS.has(m)))].filter(needsAsking);

  // The directory is hand-written and answers instantly; only what it doesn't know goes to Gemini.
  const toAsk: string[] = [];
  for (const raw of unknown) {
    const dir = fromDirectory(raw);
    if (dir) { aliases.set(merchantKey(raw), dir); await saveAlias(userId, raw, dir); } else toAsk.push(raw);
  }
  const history = toAsk.length ? await historyFor(userId) : '';
  const batches: string[][] = [];
  for (let i = 0; i < toAsk.length; i += BATCH) batches.push(toAsk.slice(i, i + BATCH));
  let failed = 0;
  let lastError: string | null = null;
  for (let i = 0; i < batches.length; i += PARALLEL) {
    await Promise.all(batches.slice(i, i + PARALLEL).map(async batch => {
      const { names, error } = await askTidy(apiKey, batch, history, 25_000);
      if (error) { failed += batch.length; lastError = error; return; }
      for (const raw of batch) {
        const before = aliases.get(merchantKey(raw));
        // An earlier saved name stays, so transactions already renamed don't change again.
        const tidy = { ...(names[raw] ?? { name: raw, categoryId: null, domain: null }), ...(before ? { name: before.name } : {}) };
        aliases.set(merchantKey(raw), tidy);
        await saveAlias(userId, raw, tidy);
      }
    }));
  }

  let changed = 0;
  const now = new Date().toISOString();
  for (const row of rows) {
    if (row.direction === 'transfer') continue;
    const key = merchantKey(rawOf(row));
    const tidy = aliases.get(key);
    if (!tidy) continue;
    const rename = row.description === null && tidy.name !== row.merchant;
    // Fills an empty category, or replaces the one a previous tidy chose. A category the person picked themselves is left alone.
    const categorise = tidy.categoryId !== null && tidy.categoryId !== row.categoryId && (row.categoryId === null || row.categoryId === earlier.get(key));
    if (!rename && !categorise) continue;
    await db.update(schema.transactions).set({
      ...(rename ? { merchant: tidy.name, description: row.merchant } : {}),
      ...(categorise ? { category_id: tidy.categoryId } : {}),
      updated_at: now, rev: sql`nextval('sync_rev')`,
    }).where(and(eq(schema.transactions.user_id, userId), eq(schema.transactions.id, row.id)));
    changed += 1;
  }

  let tidiedAt = await lastTidiedAt(userId);
  if (failed === 0) {
    tidiedAt = now;
    const values = { merchants_tidied_at: now, merchants_tidied_rev: Number(top), updated_at: now };
    await db.insert(schema.userSettings).values({ user_id: userId, ...values }).onConflictDoUpdate({ target: schema.userSettings.user_id, set: values });
  }
  return { changed, checked: rows.length, failed, error: lastError, tidiedAt };
}

/** Websites Gemini found for the person's merchants, keyed by the name shown in the app, so the app can show their logos. */
export async function merchantDomains(userId: string): Promise<Record<string, string>> {
  const rows = await db.select({ name: schema.merchantAliases.clean_name, raw: schema.merchantAliases.raw_key, domain: schema.merchantAliases.domain })
    .from(schema.merchantAliases).where(eq(schema.merchantAliases.user_id, userId));
  const out: Record<string, string> = {};
  for (const r of rows) if (r.domain) { out[merchantKey(r.name)] = r.domain; out[r.raw] = r.domain; }
  return out;
}

export interface TemplateInput {
  sample: string;
  bank: string;
  direction: Direction;
  currency: string;
  amount: string;
  merchant: string;
  lastFour: string | null;
}

export async function saveTemplate(userId: string, input: TemplateInput): Promise<{ ok: true } | { ok: false; error: string }> {
  const built = buildTemplate(input.sample, { amount: input.amount, merchant: input.merchant, lastFour: input.lastFour });
  if (!built.ok) return built;
  await db.insert(schema.smsTemplates).values({
    user_id: userId, id: randomUUID(), bank: input.bank.trim().slice(0, 60), direction: input.direction,
    currency: input.currency.trim().toUpperCase(), pattern: built.pattern, sample: input.sample.trim().slice(0, 1000),
  });
  return { ok: true };
}

export async function listTemplates(userId: string) {
  return db.select({ id: schema.smsTemplates.id, bank: schema.smsTemplates.bank, direction: schema.smsTemplates.direction, currency: schema.smsTemplates.currency, sample: schema.smsTemplates.sample })
    .from(schema.smsTemplates).where(and(eq(schema.smsTemplates.user_id, userId), isNull(schema.smsTemplates.deleted_at)))
    .orderBy(desc(schema.smsTemplates.created_at));
}

export async function deleteTemplate(userId: string, id: string): Promise<void> {
  await db.update(schema.smsTemplates).set({ deleted_at: new Date().toISOString() })
    .where(and(eq(schema.smsTemplates.user_id, userId), eq(schema.smsTemplates.id, id)));
}

/** Messages from a bank sender that nothing could read yet. */
export async function listUnreadable(userId: string) {
  return db.select({ id: schema.smsInbox.id, sender: schema.smsInbox.sender, body: schema.smsInbox.body, received_at: schema.smsInbox.received_at })
    .from(schema.smsInbox).where(and(eq(schema.smsInbox.user_id, userId), eq(schema.smsInbox.status, 'unparsed')))
    .orderBy(desc(schema.smsInbox.received_at)).limit(30);
}
