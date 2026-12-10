import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isSignUpPath, parseSignupsAllowed } from '../../src/core/signups';

describe('parseSignupsAllowed', () => {
  it('is on unless it was explicitly turned off', () => {
    assert.equal(parseSignupsAllowed(null), true);
    assert.equal(parseSignupsAllowed(undefined), true);
    assert.equal(parseSignupsAllowed('true'), true);
    assert.equal(parseSignupsAllowed('garbage'), true);
    assert.equal(parseSignupsAllowed('false'), false);
  });
});

describe('isSignUpPath', () => {
  it('matches the account-creating routes only', () => {
    assert.equal(isSignUpPath('/api/auth/sign-up/email'), true);
    assert.equal(isSignUpPath('/api/auth/sign-up'), true);
    assert.equal(isSignUpPath('/api/auth/sign-in/email'), false);
    assert.equal(isSignUpPath('/api/auth/get-session'), false);
    assert.equal(isSignUpPath('/api/auth/sign-upgrade'), false);
  });
});
