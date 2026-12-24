import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { SyncTable } from '../../src/core/outbox';
import { isSyncTable, pagePull, pickColumns, shouldApplyRemote, splitLinkKey } from '../../src/core/sync';

const empty = (): Record<SyncTable, { rev: number }[]> => ({ accounts: [], transactions: [], budgets: [], budget_categories: [], ious: [], bills: [], cost_templates: [] });
const revs = (...list: number[]) => list.map(rev => ({ rev }));

describe('pagePull', () => {
  it('moves the cursor to the highest rev when nothing filled a page', () => {
    const sets = { ...empty(), accounts: revs(3, 7), transactions: revs(5) };
    const page = pagePull(sets, 2, 10);
    assert.equal(page.cursor, 7);
    assert.equal(page.more, false);
    assert.equal(page.sets.accounts.length, 2);
  });

  it('keeps the cursor where it was when there is nothing new', () => {
    assert.deepEqual(pagePull(empty(), 9, 10), { sets: empty(), cursor: 9, more: false });
  });

  it('stops at the earliest full table and holds back rows past that point', () => {
    const sets = { ...empty(), accounts: revs(1, 2, 3), transactions: revs(2, 8, 9) };
    const page = pagePull(sets, 0, 3);
    assert.equal(page.cursor, 3);
    assert.equal(page.more, true);
    assert.deepEqual(page.sets.transactions.map(r => r.rev), [2]);
    assert.deepEqual(page.sets.accounts.map(r => r.rev), [1, 2, 3]);
  });
});

describe('shouldApplyRemote', () => {
  it('keeps a row the user changed since the last sync', () => {
    assert.equal(shouldApplyRemote({ updated_at: '2026-01-01' }, { updated_at: '2026-02-01' }, true), false);
  });
  it('takes the newer edit', () => {
    assert.equal(shouldApplyRemote({ updated_at: '2026-02-01' }, { updated_at: '2026-01-01' }, false), false);
    assert.equal(shouldApplyRemote({ updated_at: '2026-01-01' }, { updated_at: '2026-02-01' }, false), true);
  });
  it('takes a row the phone does not have', () => {
    assert.equal(shouldApplyRemote(undefined, { updated_at: '2026-01-01' }, false), true);
  });
});

describe('helpers', () => {
  it('splits link keys', () => {
    assert.deepEqual(splitLinkKey('b1:c1'), ['b1', 'c1']);
    assert.equal(splitLinkKey('nope'), null);
    assert.equal(splitLinkKey(':c'), null);
  });
  it('picks only allowed columns', () => {
    assert.deepEqual(pickColumns({ id: 'a', rev: 5, user_id: 'x', name: 'n' }, ['id', 'name']), { id: 'a', name: 'n' });
  });
  it('recognises sync tables', () => {
    assert.equal(isSyncTable('accounts'), true);
    assert.equal(isSyncTable('users'), false);
  });
});
