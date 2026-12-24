import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_LOCK_DELAY, fromBase64Url, lockDue, parseLock, personVerified, toBase64Url } from '../../src/core/app-lock';

test('the app locks once it has been out of sight for long enough', () => {
  assert.equal(lockDue(null, 1_000_000, 0), false);
  assert.equal(lockDue(1_000, 1_000, 0), true);
  assert.equal(lockDue(1_000, 60_999, 60_000), false);
  assert.equal(lockDue(1_000, 61_000, 60_000), true);
  assert.equal(lockDue(50_000, 1_000, 60_000), true, 'a clock set back must not keep it open');
});

test('a stored lock is read back, and anything damaged counts as no lock', () => {
  const lock = { credentialId: 'ab-_9', email: 'a@b.c', afterMs: 0 };
  assert.deepEqual(parseLock(JSON.stringify(lock)), lock);
  assert.equal(parseLock(JSON.stringify({ ...lock, afterMs: 123 }))?.afterMs, DEFAULT_LOCK_DELAY);
  for (const bad of [null, '', '{', 'null', '{}', JSON.stringify({ ...lock, credentialId: '' }), JSON.stringify({ ...lock, email: '' })]) assert.equal(parseLock(bad), null);
});

test('only an answer where the phone checked the person opens the lock', () => {
  const data = new Uint8Array(37);
  data[32] = 0x01;
  assert.equal(personVerified(data), false);
  data[32] = 0x05;
  assert.equal(personVerified(data), true);
  assert.equal(personVerified(data.slice(0, 33)), false);
});

test('ids survive being stored as text', () => {
  const bytes = Uint8Array.from({ length: 64 }, (_, i) => (i * 37 + 250) % 256);
  assert.match(toBase64Url(bytes), /^[\w-]+$/);
  assert.deepEqual(fromBase64Url(toBase64Url(bytes)), bytes);
});
