import assert from 'node:assert/strict';
import test from 'node:test';
import { centreSquare, initialOf, NO_PROFILE, parseProfile, signedInAs } from '../../src/core/profile';

test('a stored profile is read back, and anything that is not a picture is left out', () => {
  const profile = { name: 'Asha', email: 'a@b.c', photo: 'data:image/jpeg;base64,AA' };
  assert.deepEqual(parseProfile(JSON.stringify(profile)), profile);
  assert.equal(parseProfile(JSON.stringify({ ...profile, photo: 'https://example.com/x.png' })).photo, null);
  for (const bad of [null, '', '{', 'null', '[]']) assert.deepEqual(parseProfile(bad), NO_PROFILE);
});

test('the picture stays with its owner', () => {
  const mine = { name: 'Asha', email: 'a@b.c', photo: 'data:image/jpeg;base64,AA' };
  assert.equal(signedInAs(mine, { email: 'a@b.c', name: 'Asha P' }).photo, mine.photo);
  assert.deepEqual(signedInAs(mine, { email: 'x@y.z', name: ' ' }), { name: null, email: 'x@y.z', photo: null });
});

test('the initial comes from the name, then the email', () => {
  assert.equal(initialOf({ name: 'asha', email: 'z@b.c' }), 'A');
  assert.equal(initialOf({ name: null, email: 'z@b.c' }), 'Z');
  assert.equal(initialOf(NO_PROFILE), null);
});

test('a picture is cropped around its middle', () => {
  assert.deepEqual(centreSquare(400, 300), { x: 50, y: 0, side: 300 });
  assert.deepEqual(centreSquare(300, 500), { x: 0, y: 100, side: 300 });
});
