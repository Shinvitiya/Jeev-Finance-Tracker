import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { monthPlan } from '../../src/core/safe-to-spend';
import type { BillRow, BudgetCategoryRow, BudgetRow, TransactionRow } from '../../src/core/types';

const AT = '2026-12-01T00:00:00.000Z';
const NOW = new Date(2026, 11, 25, 15); // 25 December: 7 days left with today.
const budget = (over: Partial<BudgetRow> = {}): BudgetRow => ({
  id: 'b1', name: 'Living', limit_minor: 12_400_000, currency: 'LKR', recurrence: 'monthly', start_date: '2026-11-01', end_date: null,
  is_active: 1, rollover: 0, created_at: AT, updated_at: AT, ...over,
});
const link = (budget_id: string, category_id: string): BudgetCategoryRow => ({ budget_id, category_id });
let n = 0;
const spend = (day: number, amount_minor: number, over: Partial<TransactionRow> = {}): TransactionRow => ({
  id: `t${n++}`, account_id: null, amount_minor, currency: 'LKR', direction: 'expense', merchant: 'Shop', description: null, category_id: 'food',
  occurred_at: new Date(2026, 11, day, 12).toISOString(), created_at: AT, updated_at: AT, source: 'manual', fingerprint: null, external_reference: null,
  review_status: 'confirmed', notes: null, tags_json: '[]', linked_transfer_id: null, transfer_account_id: null, recurring_id: null, bank_name: null, ...over,
});
const bill = (over: Partial<BillRow> = {}): BillRow => ({
  id: 'r1', name: 'Internet', amount_minor: 700_000, currency: 'LKR', account_id: null, category_id: 'food', every_n: 1, unit: 'month',
  start_date: '2026-12-27', total_payments: null, paid_count: 0, ended_at: null, note: null, created_at: AT, updated_at: AT, ...over,
});
const plan = (data: Partial<Parameters<typeof monthPlan>[0]>, month = NOW, now = NOW) =>
  monthPlan({ budgets: [budget()], budgetCategories: [], transactions: [], bills: [], ...data }, month, now);

describe('monthPlan', () => {
  it('shares what is left after bills over the days left', () => {
    const p = plan({ transactions: [spend(3, 9_600_000)], bills: [bill()] })!;
    // 124,000 - 96,000 - 7,000 = 21,000 over 7 days.
    assert.deepEqual(p.today, { safeMinor: 300_000, leftMinor: 2_100_000, daysLeft: 7, billsMinor: 700_000 });
    assert.equal(p.budgetMinor, 12_400_000);
    assert.equal(p.spentMinor, 9_600_000);
  });

  it('takes what went today off today, not off the whole week', () => {
    const p = plan({ transactions: [spend(3, 10_300_000), spend(25, 100_000)] })!;
    assert.equal(p.today!.leftMinor, 2_000_000);
    assert.equal(p.today!.safeMinor, 200_000); // 3,000 for the day, 1,000 of it gone.
    assert.equal(plan({ transactions: [spend(3, 10_300_000), spend(25, 500_000)] })!.today!.safeMinor, 0);
  });

  it('does not count a bill paid today against the day', () => {
    const before = plan({ transactions: [spend(3, 9_600_000)], bills: [bill({ start_date: '2026-12-25' })] })!;
    const after = plan({ transactions: [spend(3, 9_600_000), spend(25, 700_000, { recurring_id: 'r1' })], bills: [bill({ start_date: '2026-12-25', paid_count: 1 })] })!;
    assert.deepEqual(after.today, { ...before.today, billsMinor: 0 });
  });

  it('never goes below zero, but says how far over it is', () => {
    const p = plan({ transactions: [spend(3, 13_000_000)] })!;
    assert.equal(p.today!.safeMinor, 0);
    assert.equal(p.today!.leftMinor, -600_000);
  });

  it('rounds down to whole rupees', () => {
    assert.equal(plan({ transactions: [spend(3, 12_300_050)] })!.today!.safeMinor % 100, 0);
  });

  it('sets aside overdue bills, but not paid, later, foreign or unbudgeted ones', () => {
    const data = { budgetCategories: [link('b1', 'food')] };
    const bills = [
      bill({ id: 'a', start_date: '2026-11-20', total_payments: 1 }),
      bill({ id: 'b', start_date: '2026-12-10', paid_count: 1 }),
      bill({ id: 'c', start_date: '2027-01-02' }),
      bill({ id: 'd', currency: 'USD' }),
      bill({ id: 'e', category_id: 'rent' }),
    ];
    assert.equal(plan({ ...data, bills })!.today!.billsMinor, 700_000);
  });

  it('counts only spending the budgets cover', () => {
    const p = plan({ budgetCategories: [link('b1', 'food')], transactions: [spend(2, 500), spend(2, 900, { category_id: 'rent' }), spend(2, 100, { direction: 'refund' }), spend(2, 70, { review_status: 'needs_review' })] })!;
    assert.equal(p.spentMinor, 400);
  });

  it('counts money once when budgets overlap', () => {
    const food = budget({ id: 'food', limit_minor: 1_000_000 });
    const wide = budget({ id: 'wide', limit_minor: 3_000_000 });
    const links = [link('food', 'food'), link('wide', 'food'), link('wide', 'fun')];
    assert.equal(plan({ budgets: [food, wide], budgetCategories: links })!.budgetMinor, 3_000_000);
    assert.equal(plan({ budgets: [food, budget()], budgetCategories: [link('food', 'food')] })!.budgetMinor, 12_400_000);
  });

  it('gives weekly and yearly budgets their share of the month', () => {
    const weekly = plan({ budgets: [budget({ recurrence: 'weekly', limit_minor: 700_000, start_date: '2026-12-01' })] })!;
    assert.equal(weekly.budgetMinor, 3_100_000);
    // The 25th is day 4 of its week: that week's 7,000 is untouched, then 3 days of the next.
    assert.equal(weekly.today!.leftMinor, 1_000_000);
    const yearly = plan({ budgets: [budget({ recurrence: 'yearly', limit_minor: 36_500_000, start_date: '2026-01-01' })] })!;
    assert.equal(yearly.budgetMinor, 3_100_000);
  });

  it('tracks the running total and pace by day', () => {
    const p = plan({ transactions: [spend(1, 100), spend(3, 50)] })!;
    assert.deepEqual(p.cumulative.slice(0, 4), [100, 100, 150, 150]);
    assert.equal(p.cumulative.length, 25);
    assert.equal(p.underPaceMinor, 10_000_000 - 150);
  });

  it('covers a finished month whole, with nothing to spend today', () => {
    const p = plan({}, new Date(2026, 10, 1))!;
    assert.equal(p.today, null);
    assert.equal(p.day, 30);
    assert.equal(p.underPaceMinor, 12_400_000);
  });

  it('is null without a budget for the month', () => {
    assert.equal(plan({ budgets: [] }), null);
    assert.equal(plan({ budgets: [budget({ is_active: 0 })] }), null);
    assert.equal(plan({ budgets: [budget({ currency: 'USD' })] }), null);
    assert.equal(plan({}, new Date(2026, 9, 1)), null);
  });

  it('works on the last day of the month', () => {
    const p = plan({ transactions: [spend(3, 12_000_000)] }, NOW, new Date(2026, 11, 31, 9))!;
    assert.deepEqual(p.today, { safeMinor: 400_000, leftMinor: 400_000, daysLeft: 1, billsMinor: 0 });
  });
});
