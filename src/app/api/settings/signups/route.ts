import { connection, type NextRequest } from 'next/server';
import { setSignupsAllowed, signupsAllowed } from '@/db/app-settings';
import { currentUserId } from '@/lib/auth/session';

/** Whether sign-up is open. Public on purpose: the sign-in screen asks before anyone is signed in, and it reveals nothing else. */
export async function GET() {
  await connection();
  return Response.json({ allowed: await signupsAllowed() }, { headers: { 'cache-control': 'no-store' } });
}

/** Turns sign-up on or off. Only a signed-in person can. */
export async function PUT(request: NextRequest) {
  await connection();
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: 'signed_out' }, { status: 401 });
  const body = await request.json().catch(() => ({})) as { allowed?: unknown };
  if (typeof body.allowed !== 'boolean') return Response.json({ error: 'bad_request' }, { status: 400 });
  try {
    await setSignupsAllowed(body.allowed);
  } catch {
    return Response.json({ error: 'server_not_ready' }, { status: 503 });
  }
  return Response.json({ allowed: body.allowed });
}
