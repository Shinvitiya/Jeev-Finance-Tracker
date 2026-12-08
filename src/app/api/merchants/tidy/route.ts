import { connection } from 'next/server';
import { currentUserId } from '@/lib/auth/session';
import { lastTidiedAt, savedGeminiKey, tidyExistingMerchants } from '@/db/sms-learning';

/** A long history is read in batches, so allow the request several minutes. */
export const maxDuration = 300;

/** Shortens the merchant names already in the history, using the person's own Gemini key. */
export async function POST() {
  await connection();
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: 'signed_out' }, { status: 401 });
  const key = await savedGeminiKey(userId);
  if (!key) return Response.json({ error: 'no_key' }, { status: 409 });
  return Response.json(await tidyExistingMerchants(userId, key));
}

/** When merchants were last tidied, for the Settings page. */
export async function GET() {
  await connection();
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: 'signed_out' }, { status: 401 });
  return Response.json({ lastTidiedAt: await lastTidiedAt(userId) });
}
