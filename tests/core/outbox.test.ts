import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { diffRows, outboxEntries, outboxKey } from '../../src/core/outbox';

type Row = { id: string; name: string; tags?: string[] };
const key = (row: Row) => row.id;

describe('diffRows', () => {
  it('finds new, changed and removed rows, and ignores unchanged ones', () => {
    const prev: Row[] = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }];
    const next: Row[] = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B2' }, { id: 'd', name: 'D' }];
    const diff = diffRows(prev, next, key);
    assert.deepEqual(diff.upserts.map(r => r.id), ['b', 'd']);
    assert.deepEqual(diff.deletes, ['c']);
  });

  it('treats rows with the same content as equal whatever order their keys were built in', () => {
    const diff = diffRows([{ id: 'a', name: 'A', tags: ['x'] }], [{ tags: ['x'], name: 'A', id: 'a' }], key);
    assert.deepEqual(diff, { upserts: [], deletes: [] });
  });

  it('finds nothing when nothing changed', () => {
    const rows: Row[] = [{ id: 'a', name: 'A' }];
    assert.deepEqual(diffRows(rows, rows, key), { upserts: [], deletes: [] });
  });
});

describe('outboxEntries', () => {
  it('queues one entry per changed row', () => {
    const entries = outboxEntries('accounts', { upserts: [{ id: 'a', name: 'A' }], deletes: ['z'] }, key, '2026-12-08T00:00:00.000Z');
    assert.deepEqual(entries.map(e => [e.key, e.op]), [[outboxKey('accounts', 'a'), 'upsert'], [outboxKey('accounts', 'z'), 'delete']]);
    assert.equal(entries[0].queuedAt, '2026-12-08T00:00:00.000Z');
  });

  it('gives the same key to a later change of the same row, so it replaces the earlier one', () => {
    const first = outboxEntries('transactions', { upserts: [{ id: 't', name: '1' }], deletes: [] }, key, 'a');
    const second = outboxEntries('transactions', { upserts: [], deletes: ['t'] }, key, 'b');
    assert.equal(first[0].key, second[0].key);
  });
});
