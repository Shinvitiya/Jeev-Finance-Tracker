import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { moveItem, orderByIds } from '../../src/core/reorder';

describe('moveItem', () => {
  it('moves an item down and up', () => {
    assert.deepEqual(moveItem(['a', 'b', 'c', 'd'], 0, 2), ['b', 'c', 'a', 'd']);
    assert.deepEqual(moveItem(['a', 'b', 'c', 'd'], 3, 1), ['a', 'd', 'b', 'c']);
  });

  it('clamps the target and ignores a bad source', () => {
    assert.deepEqual(moveItem(['a', 'b', 'c'], 0, 9), ['b', 'c', 'a']);
    assert.deepEqual(moveItem(['a', 'b', 'c'], 2, -4), ['c', 'a', 'b']);
    assert.deepEqual(moveItem(['a', 'b'], 5, 0), ['a', 'b']);
  });

  it('does not change its input', () => {
    const items = ['a', 'b', 'c'];
    moveItem(items, 0, 2);
    assert.deepEqual(items, ['a', 'b', 'c']);
  });
});

describe('orderByIds', () => {
  const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

  it('follows the given order', () => {
    assert.deepEqual(orderByIds(items, ['c', 'a', 'b']).map(i => i.id), ['c', 'a', 'b']);
  });

  it('keeps unlisted items last and ignores unknown ids', () => {
    assert.deepEqual(orderByIds(items, ['c', 'zzz']).map(i => i.id), ['c', 'a', 'b']);
  });
});
