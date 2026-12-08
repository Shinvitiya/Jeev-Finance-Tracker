import assert from 'node:assert/strict';
import test from 'node:test';
import { decryptSecret, encryptSecret } from '../../src/db/secrets';

process.env.JEEV_SECRET = 'test-secret-that-is-long-enough-for-the-check';

test('a stored secret reads back, and is not stored as plain text', () => {
  const stored = encryptSecret('AIzaSyExampleExampleExample1234');
  assert.ok(!stored.includes('AIza'));
  assert.equal(decryptSecret(stored), 'AIzaSyExampleExampleExample1234');
});

test('a tampered value or a different server secret does not decrypt', () => {
  const stored = encryptSecret('AIzaSyExampleExampleExample1234');
  const parts = stored.split('.');
  parts[3] = Buffer.from('tampered').toString('base64url');
  assert.equal(decryptSecret(parts.join('.')), null);
  process.env.JEEV_SECRET = 'a-completely-different-server-secret-value';
  assert.equal(decryptSecret(stored), null);
  process.env.JEEV_SECRET = 'test-secret-that-is-long-enough-for-the-check';
});

test('refuses to store a secret when the server has no secret set', () => {
  const saved = process.env.JEEV_SECRET;
  delete process.env.JEEV_SECRET;
  assert.throws(() => encryptSecret('x'.repeat(30)));
  process.env.JEEV_SECRET = saved;
});
