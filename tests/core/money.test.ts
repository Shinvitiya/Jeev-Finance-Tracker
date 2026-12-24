import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formatAmount } from '../../src/core/money';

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
