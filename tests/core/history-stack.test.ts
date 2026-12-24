import assert from 'node:assert/strict';
import test from 'node:test';
import { nextStack, stepsBackTo } from '../../src/core/history-stack';

test('sub pages stack on a main page and closing them leaves nothing behind', () => {
  let stack = nextStack([], '/settings', 'opened', false);
  stack = nextStack(stack, '/settings/lock', 'opened', false);
  assert.deepEqual(stack, ['/settings', '/settings/lock']);
  assert.equal(stepsBackTo(stack, '/settings'), 1);
  stack = nextStack(stack, '/settings', 'back', false);
  assert.deepEqual(stack, ['/settings']);
  assert.deepEqual(nextStack(stack, '/', 'back', true), []);
});

test('going back several pages at once drops all of them', () => {
  assert.deepEqual(nextStack(['/settings', '/templates', '/templates/new'], '/settings', 'back', false), ['/settings']);
  assert.equal(stepsBackTo(['/settings', '/templates', '/templates/new'], '/settings'), 2);
});

test('a page that replaces another takes its place, and stays alone when it was alone', () => {
  assert.deepEqual(nextStack(['/settings', '/settings/install'], '/settings/ai', 'replaced', false), ['/settings', '/settings/ai']);
  assert.deepEqual(nextStack([], '/settings', 'replaced', false), []);
  assert.equal(stepsBackTo(['/accounts'], '/settings'), 0);
  assert.equal(stepsBackTo(['/settings'], '/settings'), 0);
});
