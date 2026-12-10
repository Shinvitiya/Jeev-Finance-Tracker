import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { TransactionRow } from '../../src/core/types';
import { suggestVendors, usedVendors } from '../../src/core/vendors';

const tx = (merchant: string, over: Partial<TransactionRow> = {}): TransactionRow => ({
  id: merchant + Math.random(), merchant, direction: 'expense', review_status: 'confirmed', category_id: null, occurred_at: '2026-12-01T00:00:00.000Z', ...over,
} as TransactionRow);

describe('usedVendors', () => {
  it('counts only confirmed expenses, ignoring case, and puts the most used first', () => {
    const list = usedVendors([tx('Keells'), tx('keells'), tx('Gym'), tx('Salary', { direction: 'income' }), tx('Pending', { review_status: 'needs_review' })]);
    assert.deepEqual(list.map(v => [v.name, v.uses]), [['Keells', 2], ['Gym', 1]]);
  });
  it('uses the name and category from the latest purchase', () => {
    const list = usedVendors([tx('KEELLS', { category_id: 'a', occurred_at: '2026-11-01T00:00:00.000Z' }), tx('Keells', { category_id: 'b', occurred_at: '2026-12-01T00:00:00.000Z' })]);
    assert.deepEqual(list, [{ name: 'Keells', categoryId: 'b', uses: 2 }]);
  });
});

describe('suggestVendors', () => {
  it('offers your own vendors first, then subscriptions, when nothing is typed', () => {
    const list = suggestVendors([tx('My Gym')], '', 4);
    assert.equal(list[0].name, 'My Gym');
    assert.equal(list.length, 4);
    assert.ok(list.slice(1).every(v => v.categoryId === 'system.subscriptions' && v.uses === 0));
  });
  it('filters by what is typed, with names that start with it first', () => {
    const list = suggestVendors([tx('The Gym Co'), tx('Gymshark')], 'gym');
    assert.deepEqual(list.slice(0, 2).map(v => v.name), ['Gymshark', 'The Gym Co']);
  });
  it('finds a built-in vendor by one of its patterns', () => {
    assert.ok(suggestVendors([], 'cargills').some(v => v.name === 'Cargills Food City'));
  });
  it('leaves out the vendor that is exactly what was typed and does not repeat a built-in one you already use', () => {
    assert.ok(!suggestVendors([tx('Spotify')], 'spotify').some(v => v.name.toLowerCase() === 'spotify'));
    assert.equal(suggestVendors([tx('Spotify')], '', 40).filter(v => v.name.toLowerCase() === 'spotify').length, 1);
  });
  it('returns nothing for text no vendor contains', () => {
    assert.deepEqual(suggestVendors([], 'zzzzqqq'), []);
  });
});
