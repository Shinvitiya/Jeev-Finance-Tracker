import { connection, type NextRequest } from 'next/server';
import { pullChanges } from '@/db/sync';
import { currentUserId } from '@/lib/auth/session';

const LIMIT = 300;

/** Everything changed since the `since` cursor (the highest `rev` the phone has seen), one page at a time. */
export async function GET(request: NextRequest) {
  // Always runs per request, never at build time: it depends on the signed-in user's cookie.
  await connection();
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: 'signed_out' }, { status: 401 });

  const since = Number(request.nextUrl.searchParams.get('since') ?? 0);
  if (!Number.isSafeInteger(since) || since < 0) return Response.json({ error: 'bad_request' }, { status: 400 });

  const page = await pullChanges(userId, since, LIMIT);
  return Response.json({ rows: page.sets, cursor: page.cursor, more: page.more });
}
