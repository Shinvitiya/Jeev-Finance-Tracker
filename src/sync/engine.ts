import { outboxKey, sameRow, type OutboxEntry, type SyncTable } from '@/core/outbox';
import { shouldApplyRemote, SYNC_TABLES, type PushChange } from '@/core/sync';
import { localDb } from '@/local/db';

export type SyncOutcome = 'synced' | 'signed-out' | 'offline' | 'error';
export interface SyncResult {
  outcome: SyncOutcome;
  /** Changes sent to the server. */
  pushed: number;
  /** Rows from the server that changed this phone's copy. The screens should reload when this isn't zero. */
  pulled: number;
}

const CURSOR = 'cursor';
const PUSH_BATCH = 100;
const MAX_ROUNDS = 50;

type Stored = Record<string, unknown> & { updated_at?: string };

/** The phone's table for a sync table, loosely typed: the engine treats every table the same way. */
function tableFor(name: SyncTable) {
  const db = localDb();
  return (name === 'budget_categories' ? db.budget_categories : db[name]) as unknown as {
    get(key: string): Promise<Stored | undefined>;
    put(row: Stored): Promise<unknown>;
    delete(key: string): Promise<void>;
  };
}

/** Turns an outbox entry into what the server needs, reading the row as it is now. Null when there is nothing left to send. */
async function toChange(entry: OutboxEntry): Promise<PushChange | null> {
  if (entry.op === 'delete') return { table: entry.table, op: 'delete', key: entry.rowKey, updated_at: entry.queuedAt };
  const row = await tableFor(entry.table).get(entry.rowKey);
  if (!row) return null;
  const { key, ...fields } = row;
  void key;
  return { table: entry.table, op: 'upsert', key: entry.rowKey, row: fields, updated_at: row.updated_at ?? entry.queuedAt };
}

type PushOutcome = 'done' | SyncOutcome;

async function push(): Promise<{ outcome: PushOutcome; sent: number }> {
  const db = localDb();
  let sent = 0;
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const entries = await db.outbox.orderBy('queuedAt').limit(PUSH_BATCH).toArray();
    if (!entries.length) return { outcome: 'done', sent };

    const changes: PushChange[] = [];
    for (const entry of entries) {
      const change = await toChange(entry);
      if (change) changes.push(change);
    }

    if (changes.length) {
      let response: Response;
      try {
        response = await fetch('/api/sync/push', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ changes }) });
      } catch { return { outcome: 'offline', sent }; }
      if (response.status === 401) return { outcome: 'signed-out', sent };
      if (!response.ok) return { outcome: 'error', sent };
      sent += changes.length;
    }

    // Clear what was sent, but keep an entry the user has changed again since it was read: its newer change still needs sending.
    await db.transaction('rw', db.outbox, async () => {
      for (const entry of entries) {
        const current = await db.outbox.get(entry.key);
        if (current && current.queuedAt === entry.queuedAt) await db.outbox.delete(entry.key);
      }
    });
  }
  return { outcome: 'error', sent };
}

interface PullBody { rows: Record<SyncTable, (Stored & { rev: number; deleted_at: string | null })[]>; cursor: number; more: boolean }

/** Applies one page of server rows to the phone, and moves the cursor, in one transaction. Returns how many rows changed. */
async function applyPage(body: PullBody): Promise<number> {
  const db = localDb();
  let changed = 0;
  await db.transaction('rw', [db.accounts, db.transactions, db.budgets, db.budget_categories, db.ious, db.bills, db.cost_templates, db.outbox, db.meta], async () => {
    for (const name of SYNC_TABLES) {
      const table = tableFor(name);
      for (const remote of body.rows[name] ?? []) {
        const { rev, deleted_at, ...fields } = remote;
        void rev;
        const key = name === 'budget_categories' ? `${fields.budget_id}:${fields.category_id}` : String(fields.id);
        const local = await table.get(key);
        const pending = !!(await db.outbox.get(outboxKey(name, key)));
        if (!shouldApplyRemote(local, { updated_at: String(fields.updated_at) }, pending)) continue;
        if (deleted_at) {
          if (local) { await table.delete(key); changed++; }
          continue;
        }
        // Budget category links keep no timestamp on the phone, so drop the server's before comparing and storing.
        const stored: Stored = name === 'budget_categories' ? { key, budget_id: fields.budget_id, category_id: fields.category_id } : fields;
        if (local && sameRow(local, stored)) continue;
        await table.put(stored);
        changed++;
      }
    }
    await db.meta.put({ key: CURSOR, value: String(body.cursor) });
  });
  return changed;
}

async function pull(): Promise<{ outcome: SyncOutcome; pulled: number }> {
  const db = localDb();
  let pulled = 0;
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const since = Number((await db.meta.get(CURSOR))?.value ?? 0);
    let response: Response;
    try { response = await fetch(`/api/sync/pull?since=${since}`, { cache: 'no-store' }); } catch { return { outcome: 'offline', pulled }; }
    if (response.status === 401) return { outcome: 'signed-out', pulled };
    if (!response.ok) return { outcome: 'error', pulled };
    const body = (await response.json()) as PullBody;
    pulled += await applyPage(body);
    if (!body.more) return { outcome: 'synced', pulled };
  }
  return { outcome: 'error', pulled };
}

const OWNER = 'owner';

/**
 * Records whose data this phone holds. The first user to sign in claims what is already here. If someone else signs in
 * later, the previous user's data is cleared first, so it can never be sent to the new account. Returns true when it cleared.
 */
export async function claimOwner(userId: string): Promise<boolean> {
  const db = localDb();
  const owner = (await db.meta.get(OWNER))?.value;
  if (owner === userId) return false;
  await db.transaction('rw', [db.accounts, db.transactions, db.budgets, db.budget_categories, db.ious, db.bills, db.cost_templates, db.outbox, db.meta], async () => {
    if (owner) {
      await Promise.all([db.accounts.clear(), db.transactions.clear(), db.budgets.clear(), db.budget_categories.clear(), db.ious.clear(), db.bills.clear(), db.cost_templates.clear(), db.outbox.clear()]);
      await db.meta.delete(CURSOR);
    }
    await db.meta.put({ key: OWNER, value: userId });
  });
  return !!owner;
}

let running: Promise<SyncResult> | null = null;

/** Sends what was queued offline, then fetches what other devices changed. Calls made while a sync is running share it. */
export function runSync(): Promise<SyncResult> {
  running ??= (async (): Promise<SyncResult> => {
    try {
      const pushed = await push();
      if (pushed.outcome !== 'done') return { outcome: pushed.outcome, pushed: pushed.sent, pulled: 0 };
      const pulled = await pull();
      return { outcome: pulled.outcome, pushed: pushed.sent, pulled: pulled.pulled };
    } catch {
      return { outcome: 'error', pushed: 0, pulled: 0 };
    } finally {
      running = null;
    }
  })();
  return running;
}
