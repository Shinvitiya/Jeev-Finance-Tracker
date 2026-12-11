import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { monthlySchedule } from '../../src/core/bill-schedule';
import type { BillRow } from '../../src/core/types';

const NOW = '2026-12-11T09:00:00.000Z';
const bill = (over: Partial<BillRow> = {}): BillRow => ({
  id: 'b1', name: 'Spotify', amount_minor: 99000, currency: 'LKR', account_id: null, category_id: 'c1', every_n: 1, unit: 'month',
  start_date: '2026-12-05', total_payments: null, paid_count: 0, ended_at: null, note: null, created_at: NOW, updated_at: NOW, ...over,
});
const TODAY = '2026-12-11';

describe('monthlySchedule', () => {
  it('lays a subscription out month by month, through the horizon', () => {
    const months = monthlySchedule([bill({ paid_count: 1 })], TODAY, { ongoing: 3 });
    assert.deepEqual(months.map(m => m.month), ['2026-12', '2027-01', '2027-02']);
    assert.deepEqual(months[0].payments.map(p => [p.dueDate, p.paid]), [['2026-12-05', true]]);
    assert.equal(months[1].payments[0].paid, false);
  });

  it('totals each month and says what is still to pay, per currency', () => {
    const plan = bill({ id: 'p', name: 'Koko', amount_minor: 500000, total_payments: 3, start_date: '2026-12-15' });
    const done = bill({ id: 'd', name: 'Gym', amount_minor: 200000, paid_count: 1, start_date: '2026-12-02' });
    const usd = bill({ id: 'u', name: 'iCloud', amount_minor: 1000, currency: 'USD', start_date: '2026-12-20' });
    const [december] = monthlySchedule([plan, done, usd], TODAY, { ongoing: 1, plans: 1 });
    assert.deepEqual(december.payments.map(p => p.name), ['Gym', 'Koko', 'iCloud']);
    assert.deepEqual(december.totals, { LKR: 700000, USD: 1000 });
    assert.deepEqual(december.leftTotals, { LKR: 500000, USD: 1000 });
  });

  it('stops a fixed plan at its last payment and numbers each one', () => {
    const months = monthlySchedule([bill({ total_payments: 3, start_date: '2026-12-15', paid_count: 1 })], TODAY);
    assert.deepEqual(months.map(m => m.month), ['2026-12', '2027-01', '2027-02']);
    assert.deepEqual(months.flatMap(m => m.payments.map(p => [p.number, p.of, p.paid])), [[1, 3, true], [2, 3, false], [3, 3, false]]);
  });

  it('starts at an earlier month while a payment there is overdue', () => {
    const months = monthlySchedule([bill({ start_date: '2026-10-05', paid_count: 1 })], TODAY, { ongoing: 2 });
    assert.deepEqual(months.map(m => m.month), ['2026-11', '2026-12', '2027-01']);
    assert.equal(months[0].payments[0].paid, false);
  });

  it('ignores months before the current one when everything there is paid', () => {
    const months = monthlySchedule([bill({ start_date: '2026-10-05', paid_count: 3 })], TODAY, { ongoing: 2 });
    assert.equal(months[0].month, '2026-12');
  });

  it('keeps only what a cancelled bill already paid', () => {
    const months = monthlySchedule([bill({ ended_at: NOW, paid_count: 1, start_date: '2026-12-05' })], TODAY, { ongoing: 6 });
    assert.deepEqual(months.map(m => m.month), ['2026-12']);
    assert.equal(months[0].payments[0].paid, true);
  });

  it('leaves out months with nothing in them and handles no bills', () => {
    assert.deepEqual(monthlySchedule([], TODAY), []);
    const yearly = bill({ unit: 'year', start_date: '2026-12-25' });
    assert.deepEqual(monthlySchedule([yearly], TODAY, { ongoing: 12 }).map(m => m.month), ['2026-12']);
  });

  it('shows a subscription for only a few months, but an instalment plan to its end, tucking the later months away', () => {
    const plan = bill({ id: 'p', name: 'Koko', total_payments: 6, start_date: '2026-12-15' });
    const months = monthlySchedule([bill(), plan], TODAY);
    assert.deepEqual(months.map(m => [m.month, m.later]), [
      ['2026-12', false], ['2027-01', false], ['2027-02', false], ['2027-03', true], ['2027-04', true], ['2027-05', true],
    ]);
    assert.deepEqual(months[3].payments.map(p => p.name), ['Koko']);
    assert.equal(months[2].payments.length, 2);
  });
});
