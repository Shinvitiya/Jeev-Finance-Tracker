import { connection, type NextRequest } from 'next/server';
import { cleanDomain } from '@/core/sms-ai';
import { DEFAULT_CATEGORIES } from '@/lib/categories';
import { currentUserId } from '@/lib/auth/session';
import { editMerchant, listMerchants } from '@/db/merchants';

export async function GET() {
  await connection();
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: 'signed_out' }, { status: 401 });
  return Response.json({ merchants: await listMerchants(userId) });
}

const CATEGORY_IDS = new Set(DEFAULT_CATEGORIES.filter(c => c.type === 'expense').map(c => c.id));

/** Saves the person's correction to one merchant: its name, category and website. */
export async function PUT(request: NextRequest) {
  await connection();
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: 'signed_out' }, { status: 401 });
  const body = await request.json().catch(() => ({})) as { name?: unknown; newName?: unknown; categoryId?: unknown; domain?: unknown };
  const name = typeof body.name === 'string' ? body.name : '';
  const newName = typeof body.newName === 'string' ? body.newName.trim() : '';
  const categoryId = typeof body.categoryId === 'string' && CATEGORY_IDS.has(body.categoryId) ? body.categoryId : null;
  const rawDomain = typeof body.domain === 'string' ? body.domain.trim() : '';
  const domain = rawDomain ? cleanDomain(rawDomain) : null;
  if (!name || newName.length < 2 || newName.length > 40) return Response.json({ error: 'bad_name' }, { status: 400 });
  if (rawDomain && !domain) return Response.json({ error: 'bad_domain' }, { status: 400 });
  return Response.json(await editMerchant(userId, { name, newName, categoryId, domain }));
}
