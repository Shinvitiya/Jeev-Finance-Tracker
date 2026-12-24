import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CATEGORY_ART } from '../../src/components/category-art';
import { rankCategories, shortCategories } from '../../src/core/category-order';
import type { CategoryRow, TransactionRow } from '../../src/core/types';
import { DEFAULT_CATEGORIES } from '../../src/lib/categories';

const cats = ['a', 'b', 'c', 'd', 'e'].map(id => ({ id }) as CategoryRow);
const tx = (category_id: string | null, review_status = 'confirmed') => ({ category_id, review_status }) as TransactionRow;
const ids = (list: CategoryRow[]) => list.map(c => c.id).join('');

describe('category order', () => {
  it('puts the most used first and leaves the rest in order', () => {
    assert.equal(ids(rankCategories(cats, [tx('d'), tx('d'), tx('b'), tx(null), tx('e', 'needs_review')])), 'dbace');
    assert.equal(ids(rankCategories(cats, [])), 'abcde');
  });
  it('shows the first few, always with the selected ones', () => {
    assert.equal(ids(shortCategories(cats, [], 3)), 'abc');
    assert.equal(ids(shortCategories(cats, ['b'], 3)), 'abc');
    assert.equal(ids(shortCategories(cats, ['e'], 3)), 'abe');
    assert.equal(ids(shortCategories(cats, ['b', 'c', 'd', 'e'], 3)), 'bcde');
  });
});

describe('category pictures', () => {
  it('gives every category a picture and a colour of its own', () => {
    for (const c of DEFAULT_CATEGORIES) assert.ok(CATEGORY_ART[c.icon], `${c.name} has no picture`);
    assert.equal(new Set(DEFAULT_CATEGORIES.map(c => c.icon)).size, DEFAULT_CATEGORIES.length);
    assert.equal(new Set(DEFAULT_CATEGORIES.map(c => c.color)).size, DEFAULT_CATEGORIES.length);
  });
});
