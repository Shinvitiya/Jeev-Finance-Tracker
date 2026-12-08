import { connection, type NextRequest } from 'next/server';
import { checkGeminiKey, clearGeminiKey, geminiStatus, saveGeminiKey } from '@/db/gemini';
import { currentUserId } from '@/lib/auth/session';

/** Whether a Gemini key is saved. The key itself is never sent back. */
export async function GET() {
  await connection();
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: 'signed_out' }, { status: 401 });
  return Response.json(await geminiStatus(userId));
}

/** Checks the key with Google, then stores it encrypted. */
export async function PUT(request: NextRequest) {
  await connection();
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: 'signed_out' }, { status: 401 });
  const payload = await request.json().catch(() => ({})) as { key?: unknown };
  const key = typeof payload.key === 'string' ? payload.key.trim() : '';
  if (key.length < 20 || key.length > 200 || /\s/.test(key)) return Response.json({ error: 'bad_key' }, { status: 400 });
  const check = await checkGeminiKey(key);
  if (!check.ok) return Response.json({ error: 'rejected', detail: check.detail }, { status: 422 });
  try {
    await saveGeminiKey(userId, key);
  } catch {
    return Response.json({ error: 'server_not_ready' }, { status: 503 });
  }
  return Response.json(await geminiStatus(userId));
}

export async function DELETE() {
  await connection();
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: 'signed_out' }, { status: 401 });
  await clearGeminiKey(userId);
  return Response.json({ configured: false, hint: null });
}
