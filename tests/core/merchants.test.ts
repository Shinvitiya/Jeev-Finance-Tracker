import assert from 'node:assert/strict';
import test from 'node:test';
import { matchMerchant, MERCHANT_DOMAINS, type MerchantEntry } from '../../src/core/merchants';

const directory: MerchantEntry[] = [
  { name: 'PickMe', patterns: ['PICKME'], domain: 'pickme.lk', categoryId: 'system.transport' },
  { name: 'PickMe Food', patterns: ['PICKME FOOD'], domain: 'pickme.lk', categoryId: 'system.dining' },
  { name: 'KFC', patterns: ['KFC'], domain: 'kfc.lk', categoryId: 'system.dining' },
  { name: 'Keells', patterns: ['KEELLS', 'KEELLS SUPER'], domain: 'keellssuper.com', categoryId: 'system.groceries' },
];

test('matches raw SMS text with punctuation and branch suffixes', () => {
  assert.equal(matchMerchant('KEELLS SUPER-NAWALA', directory)?.name, 'Keells');
  assert.equal(matchMerchant('keells', directory)?.name, 'Keells');
});

test('longest pattern wins', () => {
  assert.equal(matchMerchant('PICKME FOOD COLOMBO', directory)?.name, 'PickMe Food');
  assert.equal(matchMerchant('PICKME TRIP 123', directory)?.name, 'PickMe');
});

test('patterns only match whole words', () => {
  assert.equal(matchMerchant('KFCX TRADING', directory), null);
  assert.equal(matchMerchant('KFC MAJESTIC', directory)?.name, 'KFC');
});

test('unknown or empty merchants return null', () => {
  assert.equal(matchMerchant('SOME LOCAL SHOP', directory), null);
  assert.equal(matchMerchant('  ', directory), null);
});

test('built-in directory covers common merchants and exposes their domains', () => {
  assert.equal(matchMerchant('CARGILLS FOODCITY KOT')?.name, 'Cargills Food City');
  assert.ok(MERCHANT_DOMAINS.has('keellssuper.com'));
});

test('Sri Lankan and tech merchants the AI got wrong are known', () => {
  assert.equal(matchMerchant('KOKO COLOMBO 03')?.categoryId, 'system.bnpl');
  assert.equal(matchMerchant('MINTPAY PVT LTD COLOMBO 06')?.categoryId, 'system.bnpl');
  assert.equal(matchMerchant('CARAVAN FRESH THIHARIYA')?.categoryId, 'system.dining');
  assert.equal(matchMerchant('RAILWAY +14157077675 US')?.categoryId, 'system.subscriptions');
  assert.equal(matchMerchant('GOOGLE CLOUD')?.name, 'Google Cloud');
});
