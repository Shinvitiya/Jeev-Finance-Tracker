import { and, eq, isNull, ne, sql } from 'drizzle-orm';
import { matchMerchant } from '@/core/merchants';
import { merchantKey } from '@/core/sms-ai';
import { db, schema } from './index';

export interface MerchantSummary {
  name: string;
  count: number;
  categoryId: string | null;
  domain: string | null;
  /** True when the person set it on the Merchants page. */
  edited: boolean;
}

/** The merchants the person has paid, in their history, most used first, with the category most of their transactions have. */
export async function listMerchants(userId: string): Promise<MerchantSummary[]> {
  const t = schema.transactions;
  const rows = await db.select({ name: t.merchant, count: sql<number>`count(*)::int`, categoryId: sql<string | null>`mode() within group (order by ${t.category_id})` })
    .from(t)
    .where(and(eq(t.user_id, userId), isNull(t.deleted_at), sql`${t.direction} in ('expense', 'refund')`))
    .groupBy(t.merchant)
    .orderBy(sql`count(*) desc`, t.merchant);
  const aliases = await db.select().from(schema.merchantAliases).where(eq(schema.merchantAliases.user_id, userId));
  // Aliases are keyed by the bank's raw name, but what the app shows is the tidied name, so look up by either.
  const byName = new Map(aliases.map(a => [merchantKey(a.clean_name), a]));
  return rows.map(r => {
    const alias = byName.get(merchantKey(r.name)) ?? aliases.find(a => a.raw_key === merchantKey(r.name));
    return { name: r.name, count: r.count, categoryId: r.categoryId, domain: alias?.domain ?? matchMerchant(r.name)?.domain ?? null, edited: alias?.locked ?? false };
  });
}

export interface MerchantEdit { name: string; newName: string; categoryId: string | null; domain: string | null }

/**
 * Applies the person's correction to every transaction from a merchant, and remembers it so later messages from the same
 * merchant follow it. The original names are kept in `description` and as the keys the correction is remembered under.
 * Changed rows get a new `rev` so the phone picks them up on its next sync.
 */
export async function editMerchant(userId: string, edit: MerchantEdit): Promise<{ updated: number }> {
  const t = schema.transactions;
  const where = and(eq(t.user_id, userId), eq(t.merchant, edit.name), isNull(t.deleted_at), ne(t.direction, 'transfer'));
  const raws = await db.select({ raw: sql<string>`coalesce(${t.description}, ${t.merchant})` }).from(t).where(where);
  const keys = new Set([...raws.map(r => merchantKey(r.raw)), merchantKey(edit.name), merchantKey(edit.newName)]);
  const renamed = edit.newName !== edit.name;
  const updated = await db.update(t).set({
    merchant: edit.newName, category_id: edit.categoryId,
    ...(renamed ? { description: sql`coalesce(${t.description}, ${t.merchant})` } : {}),
    updated_at: new Date().toISOString(), rev: sql`nextval('sync_rev')`,
  }).where(where).returning({ id: t.id });
  for (const key of keys) {
    const values = { clean_name: edit.newName, category_id: edit.categoryId, domain: edit.domain, version: 99, locked: true };
    await db.insert(schema.merchantAliases).values({ user_id: userId, raw_key: key, ...values })
      .onConflictDoUpdate({ target: [schema.merchantAliases.user_id, schema.merchantAliases.raw_key], set: values });
  }
  return { updated: updated.length };
}
