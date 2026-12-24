import type { NextRequest } from 'next/server';
import { failureReason } from '@/core/db-errors';
import { isSyncTable, type PushChange } from '@/core/sync';
import { applyChange, type ChangeResult } from '@/db/sync';
import { currentUserId } from '@/lib/auth/session';

const MAX_CHANGES = 200;
const BATCH = 10;

function parseChanges(body: unknown): PushChange[] | null {
  const list = (body as { changes?: unknown } | null)?.changes;
  if (!Array.isArray(list) || list.length > MAX_CHANGES) return null;
  const changes: PushChange[] = [];
  for (const item of list as Record<string, unknown>[]) {
    if (!item || !isSyncTable(item.table) || (item.op !== 'upsert' && item.op !== 'delete')) return null;
    if (typeof item.key !== 'string' || !item.key || typeof item.updated_at !== 'string') return null;
    const row = item.row && typeof item.row === 'object' && !Array.isArray(item.row) ? (item.row as Record<string, unknown>) : undefined;
    changes.push({ table: item.table, op: item.op, key: item.key, row, updated_at: item.updated_at });
  }
  return changes;
}

/**
 * Takes the changes a phone queued while offline. Replies with what happened to each, keyed `table:key`: `applied`, `stale`
 * (a newer edit already won) or `rejected`. The phone clears all three from its outbox. If the database fails part way, the
 * whole push answers 503 and the phone sends it again; repeating a change that was already applied does no harm.
 */
export async function POST(request: NextRequest) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: 'signed_out' }, { status: 401 });

  const changes = parseChanges(await request.json().catch(() => null));
  if (!changes) return Response.json({ error: 'bad_request' }, { status: 400 });

  const results: Record<string, ChangeResult> = {};
  for (let i = 0; i < changes.length; i += BATCH) {
    const batch = changes.slice(i, i + BATCH);
    let done: ChangeResult[];
    try {
      done = await Promise.all(batch.map(change => applyChange(userId, change)));
    } catch (error) {
      console.error('Sync push failed:', failureReason(error));
      return Response.json({ error: 'unavailable' }, { status: 503 });
    }
    batch.forEach((change, j) => { results[`${change.table}:${change.key}`] = done[j]; });
  }
  return Response.json({ results });
}
