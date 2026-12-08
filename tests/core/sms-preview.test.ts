import assert from 'node:assert/strict';
import test from 'node:test';
import { parsePreviewBankMessage } from '../../src/core/sms-preview';

test('parses a synthetic debit alert and identifies its account digits', () => {
  assert.deepEqual(parsePreviewBankMessage('Commercial Bank A/C XX4321 debited LKR 100.00 at TEST SHOP.', 'COMBANK'), {
    bank: 'Commercial Bank', amountMinor: 10000, currency: 'LKR', direction: 'expense',
    merchant: 'TEST SHOP', identifierKind: 'bank_account', lastFour: '4321', autoConfirmEligible: false,
  });
});

test('uses a recognized sender for a credit alert', () => {
  assert.deepEqual(parsePreviewBankMessage('Your account was credited Rs. 1,250.50 from COMPANY.', 'COMBANK'), {
    bank: 'Commercial Bank', amountMinor: 125050, currency: 'LKR', direction: 'income',
    merchant: 'COMPANY', identifierKind: null, lastFour: null, autoConfirmEligible: false,
  });
});

test('parses the Commercial Bank card purchase template', () => {
  assert.deepEqual(parsePreviewBankMessage('Dear Cardholder, Purchase at TEST SHOP for LKR 200.00 on 01/01/26 10:48 AM has been authorised on your debit card ending #1234.', 'COMBANK'), {
    bank: 'Commercial Bank', amountMinor: 20000, currency: 'LKR', direction: 'expense',
    merchant: 'TEST SHOP', identifierKind: 'card', lastFour: '1234', autoConfirmEligible: true,
  });
});

test('parses the Commercial Bank incoming transfer template', () => {
  assert.deepEqual(parsePreviewBankMessage('Credit for Rs. 400.00 to 0000005678 at 21:25 at DIGITAL BANKING DIVISION', 'COMBANK'), {
    bank: 'Commercial Bank', amountMinor: 40000, currency: 'LKR', direction: 'income',
    merchant: 'Bank transfer received', identifierKind: 'bank_account', lastFour: '5678', autoConfirmEligible: true,
  });
});

test('only the recognized sender can auto-confirm a Commercial Bank template', () => {
  const alert = 'Credit for Rs. 400.00 to 0000005678 at 21:25 at DIGITAL BANKING DIVISION';
  assert.equal(parsePreviewBankMessage(alert, 'UNKNOWN'), null);
  assert.equal(parsePreviewBankMessage(`Commercial Bank ${alert}`, 'UNKNOWN')?.autoConfirmEligible, false);
});

test('parses the HNB card alert from its message header and ignores the balance amount', () => {
  const alert = 'HNB SMS Alert VC : **2468 :TEST SHOP (Apprx) LKR 775.00 (01-Jan-2026 07:18:49 PM) Av.Bal : LKR 29,225.00 Hot Line: 0112462462';
  assert.deepEqual(parsePreviewBankMessage(alert), {
    bank: 'Hatton National Bank', amountMinor: 77500, currency: 'LKR', direction: 'expense',
    merchant: 'TEST SHOP', identifierKind: 'card', lastFour: '2468', autoConfirmEligible: true,
  });
  assert.equal(parsePreviewBankMessage(alert, 'HNB')?.amountMinor, 77500);
  assert.equal(parsePreviewBankMessage(alert, 'COMBANK'), null);
});

test('does not auto-confirm a truncated HNB alert', () => {
  const alert = 'HNB SMS Alert VC : **2468 :TEST SHOP (Apprx) LKR 775.00 (01-Jan-2026 07:18:49 PM)';
  assert.equal(parsePreviewBankMessage(alert)?.autoConfirmEligible, false);
  assert.equal(parsePreviewBankMessage('HNB SMS Alert VC : **2468 :Av.Bal : LKR 29,225.00'), null);
});

test('rejects OTPs, unsupported senders and malformed money', () => {
  assert.equal(parsePreviewBankMessage('COMBANK OTP 123456 for LKR 50.00 purchase', 'COMBANK'), null);
  assert.equal(parsePreviewBankMessage('A/C XX4321 debited LKR 100.00 at TEST SHOP.', 'UNKNOWN'), null);
  assert.equal(parsePreviewBankMessage('COMBANK A/C XX4321 debited LKR 1,2 at TEST SHOP.', 'COMBANK'), null);
});
