import { connection, type NextRequest } from 'next/server';
import { createSmsToken, listSmsTokens, revokeSmsToken } from '@/db/sms';
import { currentUserId } from '@/lib/auth/session';

/** The signed-in user's Shortcut tokens (never the secret itself, which is shown only when it is made). */
export async function GET() {
  await connection();
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: 'signed_out' }, { status: 401 });
  return Response.json({ tokens: await listSmsTokens(userId) });
}

export async function POST(request: NextRequest) {
  await connection();
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: 'signed_out' }, { status: 401 });
  const payload = await request.json().catch(() => ({})) as { label?: unknown };
  const label = typeof payload.label === 'string' && payload.label.trim() ? payload.label.trim().slice(0, 60) : null;
  return Response.json(await createSmsToken(userId, label));
}

export async function DELETE(request: NextRequest) {
  await connection();
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: 'signed_out' }, { status: 401 });
  const id = request.nextUrl.searchParams.get('id');
  if (!id) return Response.json({ error: 'bad_request' }, { status: 400 });
  await revokeSmsToken(userId, id);
  return Response.json({ ok: true });
}
