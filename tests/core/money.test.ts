import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formatAmount, formatMoney, moneyParts } from '../../src/core/money';

describe('moneyParts', () => {
  it('splits an amount into the pieces shown apart', () => {
    assert.deepEqual(moneyParts(123_456_705), { sign: '', currency: 'LKR', whole: '1,234,567', cents: '.05' });
    assert.deepEqual(moneyParts(-5_00, 'USD'), { sign: '-', currency: 'USD', whole: '5', cents: '.00' });
    assert.equal(moneyParts(100_00, 'JPY').cents, '');
  });
  it('says the same as formatMoney', () => {
    const p = moneyParts(987_650);
    assert.equal(formatMoney(987_650).replace(/\s/g, ' '), `${p.sign}${p.currency} ${p.whole}${p.cents}`);
  });
  it('refuses anything but whole minor units', () => {
    assert.throws(() => moneyParts(1.5));
  });
});

describe('formatAmount', () => {
  it('writes the amount without its currency, always with cents', () => {
    assert.equal(formatAmount(15_000_000), '150,000.00');
    assert.equal(formatAmount(0), '0.00');
    assert.equal(formatAmount(-5_05), '-5.05');
  });
  it('refuses anything but whole minor units', () => {
    assert.throws(() => formatAmount(1.5));
  });
});
