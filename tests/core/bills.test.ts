import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { billProblem, billStatus, buildBill, dueDateOf, dueLabel, endBill, lastDueDate, markPaid, monthlyMinor, nextDueDate, paymentTransaction, remainingMinor, resumeBill, scheduleLabel, totalMinor, unmarkPaid, type BillInput } from '../../src/core/bills';
import type { BillRow } from '../../src/core/types';

const NOW = '2026-12-11T09:00:00.000Z';
const bill = (over: Partial<BillRow> = {}): BillRow => ({
  id: 'b1', name: 'Spotify', amount_minor: 99000, currency: 'LKR', account_id: 'a1', category_id: 'c1', every_n: 1, unit: 'month',
  start_date: '2026-01-31', total_payments: null, paid_count: 0, ended_at: null, note: null, created_at: NOW, updated_at: NOW, ...over,
});

describe('dueDateOf', () => {
  it('counts every month from the start date so a 31st does not drift to the 28th', () => {
    const dates = [0, 1, 2, 3].map(i => dueDateOf(bill(), i));
    assert.deepEqual(dates, ['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30']);
  });
  it('steps by weeks, every N units and years', () => {
    assert.equal(dueDateOf(bill({ unit: 'week', every_n: 2, start_date: '2026-12-01' }), 2), '2026-12-29');
    assert.equal(dueDateOf(bill({ every_n: 3, start_date: '2026-11-15' }), 1), '2027-02-15');
    assert.equal(dueDateOf(bill({ unit: 'year', start_date: '2024-02-29' }), 1), '2025-02-28');
  });
});

describe('a fixed run (buy now, pay later)', () => {
  const plan = bill({ name: 'Koko', amount_minor: 500000, total_payments: 3, start_date: '2026-12-15' });
  it('works out the total, the last date and what is left', () => {
    assert.equal(totalMinor(plan), 1500000);
    assert.equal(lastDueDate(plan), '2027-02-15');
    assert.equal(remainingMinor(plan), 1500000);
    assert.equal(remainingMinor({ ...plan, paid_count: 2 }), 500000);
  });
  it('completes after the last payment and has no next due date', () => {
    let current = plan;
    for (let i = 0; i < 3; i++) current = markPaid(current, NOW);
    assert.equal(billStatus(current), 'completed');
    assert.equal(nextDueDate(current), null);
    assert.equal(remainingMinor(current), 0);
    assert.throws(() => markPaid(current, NOW));
  });
});

describe('a subscription (no end)', () => {
  it('moves the next due date on with each payment and never completes', () => {
    const paid = markPaid(markPaid(bill({ start_date: '2026-10-12' }), NOW), NOW);
    assert.equal(nextDueDate(paid), '2026-12-12');
    assert.equal(billStatus(paid), 'active');
    assert.equal(totalMinor(paid), null);
    assert.equal(remainingMinor(paid), null);
  });
  it('can be ended and resumed', () => {
    const ended = endBill(bill(), NOW);
    assert.equal(billStatus(ended), 'ended');
    assert.equal(nextDueDate(ended), null);
    assert.equal(billStatus(resumeBill(ended, NOW)), 'active');
  });
  it('a cancelled fixed run owes nothing more', () => {
    assert.equal(remainingMinor(endBill(bill({ total_payments: 6, amount_minor: 100 }), NOW)), 0);
  });
});

describe('monthlyMinor', () => {
  it('turns weekly, monthly and yearly bills into a monthly figure', () => {
    assert.equal(monthlyMinor(bill({ amount_minor: 120000, unit: 'year' })), 10000);
    assert.equal(monthlyMinor(bill({ amount_minor: 300000, every_n: 3 })), 100000);
    assert.equal(monthlyMinor(bill({ amount_minor: 36500, unit: 'week' })), 158601);
  });
});

describe('paymentTransaction', () => {
  it('makes a confirmed expense that points back at the bill', () => {
    const tx = paymentTransaction(bill({ total_payments: 3, paid_count: 1 }), { id: 't1', accountId: 'a2', at: NOW });
    assert.equal(tx.direction, 'expense');
    assert.equal(tx.amount_minor, 99000);
    assert.equal(tx.recurring_id, 'b1');
    assert.equal(tx.account_id, 'a2');
    assert.equal(tx.merchant, 'Spotify');
    assert.equal(tx.notes, 'Payment 2 of 3');
    assert.equal(tx.review_status, 'confirmed');
  });
});

describe('dueLabel', () => {
  it('says how close a date is', () => {
    assert.deepEqual(dueLabel('2026-12-09', '2026-12-11'), { text: '2 days overdue', tone: 'overdue' });
    assert.deepEqual(dueLabel('2026-12-10', '2026-12-11'), { text: '1 day overdue', tone: 'overdue' });
    assert.deepEqual(dueLabel('2026-12-11', '2026-12-11'), { text: 'Due today', tone: 'soon' });
    assert.deepEqual(dueLabel('2026-12-12', '2026-12-11'), { text: 'Due tomorrow', tone: 'soon' });
    assert.deepEqual(dueLabel('2026-12-15', '2026-12-11'), { text: 'In 4 days', tone: 'soon' });
    assert.equal(dueLabel('2026-12-25', '2026-12-11').tone, 'later');
  });
});

describe('scheduleLabel', () => {
  it('reads naturally', () => {
    assert.equal(scheduleLabel({ unit: 'month', every_n: 1 }), 'Every month');
    assert.equal(scheduleLabel({ unit: 'week', every_n: 2 }), 'Every 2 weeks');
  });
});

describe('buildBill and billProblem', () => {
  const input: BillInput = { name: ' iCloud+ ', amountMinor: 45000, currency: 'LKR', accountId: null, categoryId: null, everyN: 1, unit: 'month', startDate: '2026-12-20', totalPayments: null, note: ' ' };
  it('trims text and starts a new bill with nothing paid', () => {
    const row = buildBill(input, 'x', NOW);
    assert.equal(row.name, 'iCloud+');
    assert.equal(row.note, null);
    assert.equal(row.paid_count, 0);
  });
  it('keeps the payments made and the end when editing', () => {
    const row = buildBill(input, 'b1', '2027-01-01T00:00:00.000Z', bill({ paid_count: 4, ended_at: NOW }));
    assert.equal(row.paid_count, 4);
    assert.equal(row.ended_at, NOW);
    assert.equal(row.created_at, NOW);
  });
  it('rejects bad details', () => {
    assert.ok(billProblem({ ...input, name: ' ' }));
    assert.ok(billProblem({ ...input, amountMinor: 0 }));
    assert.ok(billProblem({ ...input, everyN: 0 }));
    assert.ok(billProblem({ ...input, startDate: '' }));
    assert.ok(billProblem({ ...input, startDate: '2026-02-30' }));
    assert.ok(billProblem({ ...input, totalPayments: 0 }));
    assert.ok(billProblem({ ...input, totalPayments: 2 }, 3));
    assert.equal(billProblem({ ...input, totalPayments: 3 }, 3), null);
    assert.equal(billProblem(input), null);
  });
});

describe('unmarkPaid', () => {
  it('takes back the last payment, which makes a finished plan active again', () => {
    const plan = bill({ total_payments: 2, paid_count: 1, start_date: '2026-12-15' });
    const paid = markPaid(plan, NOW);
    assert.equal(billStatus(paid), 'completed');
    const undone = unmarkPaid(paid, NOW);
    assert.equal(nextDueDate(undone), nextDueDate(plan));
    assert.equal(unmarkPaid(bill(), NOW).paid_count, 0);
  });
});
