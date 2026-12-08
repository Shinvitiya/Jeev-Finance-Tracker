import { connection } from 'next/server';
import { currentUserId } from '@/lib/auth/session';
import { merchantDomains } from '@/db/sms-learning';

/** Websites found for the person's merchants, so the app can show a logo for ones the built-in directory doesn't know. */
export async function GET() {
  await connection();
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: 'signed_out' }, { status: 401 });
  return Response.json(await merchantDomains(userId));
}
