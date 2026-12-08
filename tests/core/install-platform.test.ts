import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { detectInstallPlatform, INSTALL_SNOOZE_MS, shouldOfferInstall, shouldShowInstallHelp } from '../../src/core/install-platform';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15';

describe('detectInstallPlatform', () => {
  it('recognises iPhone and Android', () => {
    assert.equal(detectInstallPlatform(IPHONE, 5), 'ios');
    assert.equal(detectInstallPlatform(ANDROID, 5), 'android');
  });

  it('treats a touch-screen Mac user agent as iPadOS, and a real Mac as desktop', () => {
    assert.equal(detectInstallPlatform(MAC, 5), 'ios');
    assert.equal(detectInstallPlatform(MAC, 0), null);
  });
});

describe('shouldOfferInstall', () => {
  const now = 1_800_000_000_000;

  it('offers in a mobile browser that has never dismissed it', () => {
    assert.equal(shouldOfferInstall({ platform: 'ios', standalone: false, dismissedAt: null, now }), true);
  });

  it('never offers inside the installed app or on desktop', () => {
    assert.equal(shouldOfferInstall({ platform: 'ios', standalone: true, dismissedAt: null, now }), false);
    assert.equal(shouldOfferInstall({ platform: null, standalone: false, dismissedAt: null, now }), false);
  });

  it('stays away for a week after dismissal', () => {
    assert.equal(shouldOfferInstall({ platform: 'android', standalone: false, dismissedAt: now - INSTALL_SNOOZE_MS + 1, now }), false);
    assert.equal(shouldOfferInstall({ platform: 'android', standalone: false, dismissedAt: now - INSTALL_SNOOZE_MS, now }), true);
  });
});

describe('shouldShowInstallHelp', () => {
  it('shows on a phone browser, even after the popup was dismissed', () => {
    assert.equal(shouldShowInstallHelp({ platform: 'ios', standalone: false, hidden: false }), true);
    assert.equal(shouldShowInstallHelp({ platform: 'android', standalone: false, hidden: false }), true);
  });

  it('is gone once Jeev is installed, or on a desktop', () => {
    assert.equal(shouldShowInstallHelp({ platform: 'ios', standalone: true, hidden: false }), false);
    assert.equal(shouldShowInstallHelp({ platform: null, standalone: false, hidden: false }), false);
  });

  it('is gone once the person says they already added it', () => {
    assert.equal(shouldShowInstallHelp({ platform: 'ios', standalone: false, hidden: true }), false);
  });
});
