import assert from 'node:assert/strict';
import test from 'node:test';
import { AI_CATEGORIES, cleanDomain, parseAiSms, parseTidy, tidyPrompt } from '../../src/core/sms-ai';
import { DEFAULT_CATEGORIES } from '../../src/lib/categories';
import { buildTemplate, matchTemplate } from '../../src/core/sms-templates';

const SAMPLE = 'Sampath Alert: LKR 1,250.00 spent at TEST CAFE on card ending 4455 on 02/01/2026 at 10:15.';

test('a format taught from one example reads later messages of the same shape', () => {
  const built = buildTemplate(SAMPLE, { amount: '1,250.00', merchant: 'TEST CAFE', lastFour: '4455' });
  assert.ok(built.ok);
  const next = 'Sampath Alert: LKR 87.50 spent at OTHER SHOP LTD on card ending 4455 on 15/03/2026 at 21:40.';
  assert.deepEqual(matchTemplate(built.pattern, next), { amount: '87.50', merchant: 'OTHER SHOP LTD', lastFour: '4455' });
});

test('a taught format does not read a different message', () => {
  const built = buildTemplate(SAMPLE, { amount: '1,250.00', merchant: 'TEST CAFE', lastFour: '4455' });
  assert.ok(built.ok);
  assert.equal(matchTemplate(built.pattern, 'Your OTP is 123456 for LKR 10.00'), null);
  assert.equal(matchTemplate('(', 'anything'), null);
});

test('marking something that is not in the message is refused', () => {
  const built = buildTemplate(SAMPLE, { amount: '9,999.00', merchant: 'TEST CAFE' });
  assert.ok(!built.ok);
  assert.ok(!buildTemplate(SAMPLE, { amount: '1,250.00', merchant: 'NOT THERE' }).ok);
});

test('Gemini answers are checked, and a bad or non-transaction answer yields nothing', () => {
  assert.equal(parseAiSms({ isTransaction: false }), null);
  assert.equal(parseAiSms({ isTransaction: true, direction: 'expense', amount: -5, currency: 'LKR' }), null);
  assert.equal(parseAiSms('nope'), null);
  assert.deepEqual(parseAiSms({ isTransaction: true, bank: 'Sampath Bank', direction: 'expense', amount: 12.5, currency: 'lkr', merchant: ' Cafe ', lastFour: '4455', identifierKind: 'card' }),
    { bank: 'Sampath Bank', direction: 'expense', amountMinor: 1250, currency: 'LKR', merchant: 'Cafe', lastFour: '4455', identifierKind: 'card' });
});

test('category and website from Gemini are validated', () => {
  const asked = ['KEELLS COLOMBO'];
  const tidy = parseTidy({ names: [{ raw: asked[0], clean: 'Keells', category: 'groceries', domain: 'https://www.Keellssuper.com/shop' }] }, asked);
  assert.deepEqual(tidy[asked[0]], { name: 'Keells', categoryId: 'system.groceries', domain: 'keellssuper.com' });
  const bad = parseTidy({ names: [{ raw: asked[0], clean: 'Keells', category: 'weird', domain: 'localhost/../x' }] }, asked);
  assert.deepEqual(bad[asked[0]], { name: 'Keells', categoryId: null, domain: null });
  assert.equal(cleanDomain('evil.com@x'), null);
});

test('tidied names are kept only for names that were asked about', () => {
  const asked = ['KEELLS SUPER - THIHARIYA THIHARIYA', 'Spotify'];
  const tidy = parseTidy({ names: [{ raw: asked[0], clean: 'Keells' }, { raw: 'SOMETHING ELSE', clean: 'X Corp' }, { raw: 'Spotify', clean: 'Spotify' }] }, asked);
  assert.deepEqual(Object.keys(tidy), [asked[0], 'Spotify']);
  assert.equal(tidy[asked[0]].name, 'Keells');
});

test('the tidy prompt carries the Sri Lankan decision rules and the person\'s history', () => {
  const prompt = tidyPrompt(['RAILWAY +1415 US'], 'Supabase: subscriptions');
  assert.match(prompt, /KOKO and MINTPAY/);
  assert.match(prompt, /Supabase: subscriptions/);
  assert.match(prompt, /RAILWAY \+1415 US/);
});

test('every category Gemini may choose exists in the app', () => {
  const ids = new Set(DEFAULT_CATEGORIES.map(c => c.id));
  for (const category of AI_CATEGORIES) assert.ok(ids.has(`system.${category}`), category);
});
