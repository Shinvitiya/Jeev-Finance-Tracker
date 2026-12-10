import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { monthStart, monthTitle, monthWeeks } from '../../src/core/calendar';

describe('monthWeeks', () => {
  it('lays a month out in Monday-first weeks, filling with the neighbouring months', () => {
    // 1 December 2026 is a Tuesday and the month has 31 days: five weeks.
    const weeks = monthWeeks('2026-12-15');
    assert.equal(weeks.length, 5);
    assert.ok(weeks.every(week => week.length === 7));
    assert.deepEqual(weeks[0][0], { date: '2026-11-30', inMonth: false });
    assert.deepEqual(weeks[0][1], { date: '2026-12-01', inMonth: true });
    assert.deepEqual(weeks[4][3], { date: '2026-12-31', inMonth: true });
    assert.deepEqual(weeks[4][4], { date: '2027-01-01', inMonth: false });
  });
  it('needs only four weeks for a February that starts on a Monday', () => {
    // 1 February 2027 is a Monday and the month has 28 days.
    assert.equal(monthWeeks('2027-02-10').length, 4);
  });
  it('needs six weeks when a long month starts late in the week', () => {
    // 1 August 2026 is a Saturday and the month has 31 days.
    assert.equal(monthWeeks('2026-08-01').length, 6);
  });
  it('lists each day of the month exactly once', () => {
    const days = monthWeeks('2028-02-01').flat().filter(d => d.inMonth);
    assert.equal(days.length, 29);
    assert.equal(new Set(days.map(d => d.date)).size, 29);
  });
});

describe('monthStart and monthTitle', () => {
  it('find the first day and name the month', () => {
    assert.equal(monthStart('2026-12-15'), '2026-12-01');
    assert.equal(monthTitle('2026-12-15'), 'December 2026');
  });
});
