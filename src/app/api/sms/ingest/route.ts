import { connection, type NextRequest } from 'next/server';
import { ingestSms, userForSmsToken } from '@/db/sms';

const MAX_REQUEST_BYTES = 4000;

/** A date from the Shortcut in any format JavaScript can read, falling back to now (the SMS has only just arrived). */
function receivedAt(value: unknown): Date {
  if (typeof value === 'string' || typeof value === 'number') {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime()) && date.getTime() <= Date.now() + 24 * 60 * 60 * 1000) return date;
  }
  return new Date();
}

/**
 * Receives one bank SMS from the iOS Shortcut: `{ sender, body, received_at }` with `Authorization: Bearer <token>`.
 * Answers with what it did (`imported`, `review`, `duplicate`, `ignored` or `unreadable`) so the Shortcut can say so.
 */
export async function POST(request: NextRequest) {
  await connection();
  const token = /^Bearer\s+(\S+)$/i.exec(request.headers.get('authorization') ?? '')?.[1];
  const userId = token ? await userForSmsToken(token) : null;
  if (!userId) return Response.json({ error: 'bad_token' }, { status: 401 });

  const text = await request.text();
  if (text.length > MAX_REQUEST_BYTES) return Response.json({ error: 'too_large' }, { status: 413 });
  let payload: unknown;
  try { payload = JSON.parse(text); } catch { return Response.json({ error: 'bad_request' }, { status: 400 }); }
  const { sender, body, received_at } = (payload ?? {}) as Record<string, unknown>;
  if (typeof body !== 'string' || body.trim() === '' || (sender !== undefined && typeof sender !== 'string')) {
    return Response.json({ error: 'bad_request' }, { status: 400 });
  }

  const outcome = await ingestSms(userId, { sender: sender ?? '', body, receivedAt: receivedAt(received_at) });
  return Response.json(outcome);
}
