import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { failureReason, isRowRefused, sqlState } from '../../src/core/db-errors';

const withCode = (code: string) => Object.assign(new Error('db'), { code });

describe('isRowRefused', () => {
  it('is true for bad data and broken constraints, even when wrapped', () => {
    assert.equal(isRowRefused(withCode('23505')), true);
    assert.equal(isRowRefused(withCode('22P02')), true);
    assert.equal(isRowRefused(new Error('Failed query', { cause: withCode('23502') })), true);
  });

  it('is false for anything that may work later, so the change is kept', () => {
    assert.equal(isRowRefused(new TypeError('fetch failed')), false);
    assert.equal(isRowRefused(withCode('ECONNRESET')), false);
    assert.equal(isRowRefused(withCode('57P01')), false);
    assert.equal(isRowRefused(withCode('42703')), false);
    assert.equal(isRowRefused(undefined), false);
  });
});

describe('sqlState', () => {
  it('stops on an error that is its own cause', () => {
    const loop = new Error('loop');
    loop.cause = loop;
    assert.equal(sqlState(loop), null);
  });
});

describe('failureReason', () => {
  it('gives the database\'s reason and never the query with its values', () => {
    const wrapped = new Error('Failed query: insert params: Keells,125075', { cause: withCode('42703') });
    assert.equal(failureReason(wrapped), '42703: db');
    assert.equal(failureReason(new Error('Failed query: insert params: Keells,125075')), 'no code: query failed');
  });
});
