import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { budgetStartDate, buildBudget, withBudget, withoutBudget } from '../../src/core/new-budget';
import type { BudgetCategoryRow, BudgetRow } from '../../src/core/types';

// Local noon, so the date is the same in any time zone.
const NOW = new Date(2026, 11, 9, 12, 0, 0); // Wednesday 9 December 2026
const input = { name: 'Groceries', limit: '50,000', recurrence: 'monthly' as const, categoryIds: ['system.groceries'] };

describe('budgetStartDate', () => {
  it('starts monthly on the 1st, weekly on Monday and yearly on 1 January', () => {
    assert.equal(budgetStartDate('monthly', NOW), '2026-12-01');
    assert.equal(budgetStartDate('weekly', NOW), '2026-12-07');
    assert.equal(budgetStartDate('yearly', NOW), '2026-01-01');
  });

  it('puts a Sunday in the week that began the Monday before', () => {
    assert.equal(budgetStartDate('weekly', new Date(2026, 11, 13, 12)), '2026-12-07');
  });
});

describe('buildBudget', () => {
  it('builds a budget with its limit in minor units and one link per category', () => {
    const result = buildBudget({ ...input, categoryIds: ['a', 'b', 'a'] }, 'b1', NOW);
    assert.ok(result.ok);
    assert.equal(result.budget.limit_minor, 5000000);
    assert.equal(result.budget.currency, 'LKR');
    assert.equal(result.budget.is_active, 1);
    assert.deepEqual(result.links, [{ budget_id: 'b1', category_id: 'a' }, { budget_id: 'b1', category_id: 'b' }]);
  });

  it('needs a name and a positive limit', () => {
    assert.equal(buildBudget({ ...input, name: '  ' }, 'b1', NOW).ok, false);
    assert.equal(buildBudget({ ...input, limit: '' }, 'b1', NOW).ok, false);
    assert.equal(buildBudget({ ...input, limit: '0' }, 'b1', NOW).ok, false);
    assert.equal(buildBudget({ ...input, limit: 'abc' }, 'b1', NOW).ok, false);
  });

  it('keeps the start date and creation time on an edit, unless the period changes', () => {
    const first = buildBudget(input, 'b1', new Date(2026, 10, 3, 12));
    assert.ok(first.ok);
    const kept = buildBudget({ ...input, limit: '60000' }, 'b1', NOW, first.budget);
    assert.ok(kept.ok);
    assert.equal(kept.budget.start_date, '2026-11-01');
    assert.equal(kept.budget.created_at, first.budget.created_at);
    const changed = buildBudget({ ...input, recurrence: 'yearly' }, 'b1', NOW, first.budget);
    assert.ok(changed.ok);
    assert.equal(changed.budget.start_date, '2026-01-01');
  });
});

describe('withBudget and withoutBudget', () => {
  const row = (id: string): BudgetRow => ({ id, name: id, limit_minor: 100, currency: 'LKR', recurrence: 'monthly', start_date: '2026-12-01', end_date: null, is_active: 1, rollover: 0, created_at: '', updated_at: '' });
  const link = (budget_id: string, category_id: string): BudgetCategoryRow => ({ budget_id, category_id });
  const data = { budgets: [row('a'), row('b')], budgetCategories: [link('a', 'x'), link('b', 'y')] };

  it('swaps the links of an existing budget and leaves the others alone', () => {
    const next = withBudget(data, { ...row('a'), name: 'renamed' }, [link('a', 'z')]);
    assert.equal(next.budgets.length, 2);
    assert.equal(next.budgets[0].name, 'renamed');
    assert.deepEqual(next.budgetCategories, [link('b', 'y'), link('a', 'z')]);
  });

  it('adds a new budget', () => {
    assert.equal(withBudget(data, row('c'), []).budgets.length, 3);
  });

  it('removes a budget and its links', () => {
    const next = withoutBudget(data, 'a');
    assert.deepEqual(next.budgets.map(b => b.id), ['b']);
    assert.deepEqual(next.budgetCategories, [link('b', 'y')]);
  });
});
