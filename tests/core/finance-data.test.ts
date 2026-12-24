import assert from 'node:assert/strict';
import test from 'node:test';
import { emptyFinanceData } from '../../src/lib/finance-data';

test('a new install starts empty', () => {
  assert.deepEqual(emptyFinanceData(), { accounts: [], transactions: [], budgets: [], budgetCategories: [], ious: [], bills: [], costTemplates: [] });
});
