import assert from 'node:assert/strict';
import test from 'node:test';
import { parsePreviewBankMessage } from '../../src/core/sms-preview';
import { isBankNoise, isKnownBankSender, parseWithoutSender, smsFingerprintKey, smsOccurredAt } from '../../src/core/sms-ingest';

const HNB = 'HNB SMS Alert VC : **2468 :TEST SHOP (Apprx) LKR 775.00 (01-Jan-2026 07:18:49 PM) Av.Bal : LKR 29,225.00 Hot Line: 0112462462';
const COMBANK = 'Dear Cardholder, Purchase at TEST SHOP for LKR 200.00 on 01/01/26 10:48 AM has been authorised on your debit card ending #1234.';

test('reads the HNB time as Sri Lanka time', () => {
  const received = new Date('2026-01-01T13:49:00Z');
  assert.equal(smsOccurredAt(HNB, received).toISOString(), '2026-01-01T13:48:49.000Z');
});

test('reads the Commercial Bank time as Sri Lanka time, day first', () => {
  const received = new Date('2026-01-01T05:19:00Z');
  assert.equal(smsOccurredAt(COMBANK, received).toISOString(), '2026-01-01T05:18:00.000Z');
});

test('uses the arrival time when the message has no time, or one far from it', () => {
  const received = new Date('2026-01-01T05:19:00Z');
  assert.equal(smsOccurredAt('Credit for Rs. 400.00 to 0000005678 at 21:25 at DIGITAL BANKING DIVISION', received), received);
  assert.equal(smsOccurredAt(COMBANK, new Date('2026-03-01T00:00:00Z')).toISOString(), '2026-03-01T00:00:00.000Z');
  assert.equal(smsOccurredAt('on 31/02/26 10:48 AM', received), received);
});

test('the same alert delivered twice has the same fingerprint, even if it arrives later', () => {
  const parts = { bank: 'Hatton National Bank', lastFour: '2468', amountMinor: 77500, direction: 'expense' as const, merchant: 'TEST SHOP' };
  const a = smsFingerprintKey({ ...parts, occurredAt: smsOccurredAt(HNB, new Date('2026-01-01T13:49:00Z')) });
  const b = smsFingerprintKey({ ...parts, occurredAt: smsOccurredAt(HNB, new Date('2026-01-01T14:30:00Z')) });
  assert.equal(a, b);
});

test('different amounts, cards or times far apart have different fingerprints', () => {
  const base = { bank: 'Commercial Bank', lastFour: '1234', amountMinor: 20000, direction: 'expense' as const, merchant: 'Test  Shop', occurredAt: new Date('2026-01-01T05:18:00Z') };
  const key = smsFingerprintKey(base);
  assert.equal(smsFingerprintKey({ ...base, merchant: 'TEST SHOP' }), key);
  assert.notEqual(smsFingerprintKey({ ...base, amountMinor: 20100 }), key);
  assert.notEqual(smsFingerprintKey({ ...base, lastFour: '9999' }), key);
  assert.notEqual(smsFingerprintKey({ ...base, occurredAt: new Date('2026-01-01T06:18:00Z') }), key);
});

test('reads Commercial Bank formats with no sender, but never auto-confirms them', () => {
  const credit = parseWithoutSender('Credit for Rs. 400.00 to 0000005678 at 21:25 at DIGITAL BANKING DIVISION');
  assert.equal(credit?.bank, 'Commercial Bank');
  assert.equal(credit?.direction, 'income');
  assert.equal(credit?.lastFour, '5678');
  assert.equal(credit?.autoConfirmEligible, false);
  const purchase = parseWithoutSender(COMBANK);
  assert.equal(purchase?.amountMinor, 20000);
  assert.equal(purchase?.lastFour, '1234');
  assert.equal(purchase?.autoConfirmEligible, false);
});

test('without a sender, anything that is not an exact Commercial Bank format is ignored', () => {
  assert.equal(parseWithoutSender('A/C XX4321 debited LKR 100.00 at TEST SHOP.'), null);
  assert.equal(parseWithoutSender('Your account was credited Rs. 1,250.50 from COMPANY.'), null);
  // HNB's alert names itself in its header, so it is read without a sender but still never auto-confirmed.
  assert.equal(parseWithoutSender(HNB)?.bank, 'Hatton National Bank');
  assert.equal(parseWithoutSender(HNB)?.autoConfirmEligible, false);
  assert.equal(parseWithoutSender('Credit for Rs. 400.00 to 0000005678 at 21:25 at DIGITAL BANKING DIVISION. Call 0771234567'), null);
});

test('recognises bank sender names', () => {
  assert.equal(isKnownBankSender('COMBANK'), true);
  assert.equal(isKnownBankSender('Hnb'), true);
  assert.equal(isKnownBankSender('MOM'), false);
  assert.equal(isKnownBankSender(''), false);
  assert.equal(isKnownBankSender(null), false);
});

test("reads the other Commercial Bank, HNB and People's Bank formats without a sender", () => {
  const atm = parseWithoutSender('Withdrawal at NSB TEST ATM2 LK TEST LK for LKR 4,900.00 on 26/11/26 01:23 PM from card ending #3879. Click link to view the Digital Receipt for Withdrawal performed at ComBank ATMs https://vas.combank.net/rec/abc');
  assert.deepEqual([atm?.direction, atm?.transfer, atm?.amountMinor, atm?.lastFour], ['transfer', 'cash_out', 490000, '3879']);
  const deposit = parseWithoutSender('We wish to confirm a CRM Deposit at 13:22 for Rs. 2,000.00 through TEST-CRM1 BR to your account 8*****7192 https://vas.combank.net/rec/abc');
  assert.deepEqual([deposit?.direction, deposit?.merchant, deposit?.lastFour], ['income', 'Cash deposit', '7192']);
  const payment = parseWithoutSender('Thank you for your payment of LKR 9,000.00 made to Card No. 4157 XXXX XXXX 2503 on 03-11-26.');
  assert.deepEqual([payment?.bank, payment?.transfer, payment?.lastFour], ['Hatton National Bank', 'card_payment', '2503']);
  const peoples = parseWithoutSender('Dear Sir/Madam, Your A/C 014-2001****03 has been debited by Rs. 10000.00 (Cash Withd. @13:29 20/11/2026). [Av_Bal: Rs. 1715.19 at SMS generated]');
  assert.deepEqual([peoples?.bank, peoples?.transfer, peoples?.amountMinor], ["People's Bank", 'cash_out', 1000000]);
});

test('reads a foreign-currency Commercial Bank purchase, with the phone number and country removed, and never auto-confirms it', () => {
  const usd = parseWithoutSender('Dear Cardholder, Purchase at RAILWAY +14157077675 US for USD 9.83 on 21/11/26 11:37 AM has been authorised on your debit card ending #3879.');
  assert.deepEqual([usd?.currency, usd?.amountMinor, usd?.merchant, usd?.lastFour, usd?.autoConfirmEligible], ['USD', 983, 'RAILWAY', '3879', false]);
  const trusted = parsePreviewBankMessage('Dear Cardholder, Purchase at SUPABASE +6587498462 SG for USD 25.00 on 22/11/26 01:23 PM has been authorised on your debit card ending #3879.', 'COMBANK');
  assert.equal(trusted?.autoConfirmEligible, false);
});

test('an HNB CRM machine alert is a cash deposit into the card, not a purchase', () => {
  const alert = 'HNB SMS Alert VC : **2503 :HNB THIHARIYA CRM 01 Kalagedihena (Apprx) LKR 11,500.00 (20-Nov-2026 03:22:51 PM) Av.Bal : LKR 19,500.86 Hot Line: 0112462462';
  const parsed = parsePreviewBankMessage(alert);
  assert.deepEqual([parsed?.direction, parsed?.transfer, parsed?.amountMinor], ['transfer', 'card_cash_deposit', 1150000]);
});

test('drops codes, declined and cancelled notices and zero-amount pre-authorisations', () => {
  assert.equal(isBankNoise('445926 is your OTP for transaction of LKR 10.00 to KOKO on your card ending 2503.'), true);
  assert.equal(isBankNoise('Dear Cardholder, your card was declined due to insufficient funds. The attempted transaction amount was USD 20.00'), true);
  assert.equal(isBankNoise('YOUR TRANSACTION AT UBER ON YOUR CARD ENDING WITH 3879 HAS BEEN CANCELLED.'), true);
  assert.equal(isBankNoise('HNB SMS Alert VC : **2503 :ORACLE SINGAPORE (Apprx) LKR 0.00 (27-Nov-2026 01:17:46 PM) Av.Bal : LKR 13,703.84'), true);
  assert.equal(isBankNoise(COMBANK), false);
});
