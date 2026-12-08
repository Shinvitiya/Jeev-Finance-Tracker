import { connection, type NextRequest } from 'next/server';
import { ingestSms } from '@/db/sms';
import { askAboutSms, deleteTemplate, listTemplates, listUnreadable, saveTemplate, savedGeminiKey } from '@/db/sms-learning';
import { db, schema } from '@/db';
import { and, eq } from 'drizzle-orm';
import { currentUserId } from '@/lib/auth/session';
import type { Direction } from '@/core/types';

const DIRECTIONS: Direction[] = ['expense', 'income', 'transfer', 'refund'];

/** What Jeev has been taught, and the messages it couldn't read yet. */
export async function GET() {
  await connection();
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: 'signed_out' }, { status: 401 });
  return Response.json({ templates: await listTemplates(userId), unreadable: await listUnreadable(userId) });
}

/** Gemini's reading of an example message, to prefill the form. With no key saved the person fills it in themselves. */
export async function POST(request: NextRequest) {
  await connection();
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: 'signed_out' }, { status: 401 });
  const payload = await request.json().catch(() => ({})) as { sample?: unknown; sender?: unknown };
  const sample = typeof payload.sample === 'string' ? payload.sample.trim().slice(0, 1000) : '';
  if (sample.length < 15) return Response.json({ error: 'bad_request' }, { status: 400 });
  const key = await savedGeminiKey(userId);
  if (!key) return Response.json({ proposal: null });
  return Response.json({ proposal: await askAboutSms(key, typeof payload.sender === 'string' ? payload.sender : '', sample) });
}

/** Saves a format from an example and the parts the person marked, then re-reads the messages that were unreadable. */
export async function PUT(request: NextRequest) {
  await connection();
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: 'signed_out' }, { status: 401 });
  const p = await request.json().catch(() => ({})) as Record<string, unknown>;
  const text = (v: unknown) => (typeof v === 'string' ? v : '');
  const direction = DIRECTIONS.find(d => d === p.direction);
  const bank = text(p.bank).trim();
  const currency = text(p.currency).trim().toUpperCase();
  if (!direction || !bank || !/^[A-Z]{3}$/.test(currency)) return Response.json({ error: 'bad_request' }, { status: 400 });
  const result = await saveTemplate(userId, {
    sample: text(p.sample), bank, direction, currency, amount: text(p.amount).trim(), merchant: text(p.merchant).trim(),
    lastFour: /^\d{4}$/.test(text(p.lastFour).trim()) ? text(p.lastFour).trim() : null,
  });
  if (!result.ok) return Response.json({ error: 'template', message: result.error }, { status: 422 });

  // Messages that couldn't be read before may be readable now. Only count the ones that were.
  let recovered = 0;
  for (const message of await listUnreadable(userId)) {
    const outcome = await ingestSms(userId, { sender: message.sender ?? '', body: message.body ?? '', receivedAt: new Date(message.received_at) }, { recordUnreadable: false });
    if (outcome.result !== 'unreadable') {
      recovered += 1;
      await db.update(schema.smsInbox).set({ status: 'done' }).where(and(eq(schema.smsInbox.user_id, userId), eq(schema.smsInbox.id, message.id)));
    }
  }
  return Response.json({ ok: true, recovered });
}

export async function DELETE(request: NextRequest) {
  await connection();
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: 'signed_out' }, { status: 401 });
  const id = request.nextUrl.searchParams.get('id');
  if (!id) return Response.json({ error: 'bad_request' }, { status: 400 });
  await deleteTemplate(userId, id);
  return Response.json({ ok: true });
}
