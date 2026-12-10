import { eq, sql } from 'drizzle-orm';
import { parseSignupsAllowed, SIGNUPS_KEY } from '@/core/signups';
import { db, schema } from './index';

/**
 * Whether new people may sign up. If the setting can't be read (for example the migration hasn't run yet) this answers yes,
 * so a self-hosted app never locks its owner out of creating the first account.
 */
export async function signupsAllowed(): Promise<boolean> {
  try {
    const [row] = await db.select({ value: schema.appSettings.value }).from(schema.appSettings).where(eq(schema.appSettings.key, SIGNUPS_KEY)).limit(1);
    return parseSignupsAllowed(row?.value);
  } catch {
    return true;
  }
}

export async function setSignupsAllowed(allowed: boolean): Promise<void> {
  const value = String(allowed);
  await db.insert(schema.appSettings).values({ key: SIGNUPS_KEY, value })
    .onConflictDoUpdate({ target: schema.appSettings.key, set: { value, updated_at: sql`now()` } });
}
