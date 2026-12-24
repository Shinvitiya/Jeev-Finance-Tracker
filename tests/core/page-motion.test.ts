import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isSheet, motionFor } from '../../src/core/page-motion';

describe('page motion', () => {
  it('tells forms from the pages and lists they belong to', () => {
    for (const path of ['/transaction/new', '/transaction/a1', '/budgets/new', '/owed/a1', '/to-pay/new', '/recurring/a1', '/templates/new', '/accounts/new', '/accounts/a1/check', '/insights/trip/add']) assert.equal(isSheet(path), true, path);
    for (const path of ['/', '/budgets', '/owed', '/accounts', '/templates', '/settings/lock', '/insights/trip', '/insights/spending']) assert.equal(isSheet(path), false, path);
  });

  it('raises a form and drops it again', () => {
    assert.equal(motionFor('/activity', '/transaction/a1', 'opened'), 'present');
    assert.equal(motionFor('/transaction/a1', '/activity', 'back'), 'dismiss');
    assert.equal(motionFor('/transaction/new', '/accounts/a1/check', 'back'), 'dismiss');
    // A new trip is saved, and its page takes the form's place.
    assert.equal(motionFor('/insights/trip/add', '/insights/trip', 'replaced'), 'dismiss');
    // The app was opened on the form, so there was nothing underneath.
    assert.equal(motionFor('/transaction/new', '/', 'replaced'), 'dismiss');
  });

  it('slides a page in from the right, and out again', () => {
    assert.equal(motionFor('/', '/settings', 'opened'), 'push');
    assert.equal(motionFor('/settings', '/settings/lock', 'opened'), 'push');
    assert.equal(motionFor('/settings/lock', '/settings', 'back'), 'pop');
    assert.equal(motionFor('/settings', '/', 'replaced'), 'pop');
    // Going back to a form from a page it opened.
    assert.equal(motionFor('/accounts', '/transaction/new', 'back'), 'pop');
  });

  it('fades between main pages, and to and from signing in', () => {
    assert.equal(motionFor('/', '/insights', 'opened'), 'tab');
    assert.equal(motionFor('/', '/sign-in', 'opened'), 'tab');
    assert.equal(motionFor('/sign-in', '/', 'opened'), 'tab');
  });
});
