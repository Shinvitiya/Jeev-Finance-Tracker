import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { comparison, inRange, periodLabel, periodOf, periodRange, shiftPeriod } from '../../src/core/period';

const now = new Date(2026, 11, 25, 9);
const iso = (y: number, m: number, d: number, h = 0) => new Date(y, m, d, h).toISOString();

describe('periods', () => {
  it('start on their first day, whichever date inside them is given', () => {
    assert.deepEqual(periodOf('day', now), { unit: 'day', date: '2026-12-25' });
    assert.deepEqual(periodOf('month', '2026-12-25'), { unit: 'month', date: '2026-12-01' });
    assert.deepEqual(periodOf('year', now), { unit: 'year', date: '2026-01-01' });
  });

  it('run from local midnight up to the next one', () => {
    assert.deepEqual(periodRange(periodOf('day', '2026-12-31')), { start: iso(2026, 11, 31), end: iso(2027, 0, 1) });
    assert.deepEqual(periodRange(periodOf('month', '2028-02-10')), { start: iso(2028, 1, 1), end: iso(2028, 2, 1) });
    assert.deepEqual(periodRange(periodOf('year', '2026-06-10')), { start: iso(2026, 0, 1), end: iso(2027, 0, 1) });
    const day = periodRange(periodOf('day', '2026-12-25'));
    assert.deepEqual([iso(2026, 11, 24, 23), iso(2026, 11, 25), iso(2026, 11, 25, 23), iso(2026, 11, 26)].map(t => inRange(t, day)), [false, true, true, false]);
  });

  it('step across month and year ends', () => {
    assert.equal(shiftPeriod(periodOf('day', '2027-01-01'), -1).date, '2026-12-31');
    assert.equal(shiftPeriod(periodOf('month', '2026-12-05'), 1).date, '2027-01-01');
    assert.equal(shiftPeriod(periodOf('year', now), -2).date, '2024-01-01');
  });

  it('are named with the year only when it is another one', () => {
    const label = (unit: 'day' | 'month' | 'year', date: string) => periodLabel(periodOf(unit, date), now);
    assert.deepEqual([label('day', '2026-12-25'), label('day', '2026-12-24'), label('day', '2026-12-04'), label('day', '2025-12-04')], ['Today', 'Yesterday', 'Fri 4 Dec', '4 Dec 2025']);
    assert.deepEqual([label('month', '2026-11-09'), label('month', '2025-11-09'), label('year', '2025-11-09')], ['November', 'November 2025', '2025']);
  });
});

describe('comparison', () => {
  const month = (date: string) => ({ ...periodOf('month', date), unit: 'month' as const });
  const year = (date: string) => ({ ...periodOf('year', date), unit: 'year' as const });

  it('uses all of the period before a finished one', () => {
    assert.deepEqual(comparison(month('2026-11-01'), now), { range: { start: iso(2026, 9, 1), end: iso(2026, 10, 1) }, label: 'Oct' });
    assert.deepEqual(comparison(year('2025-01-01'), now), { range: { start: iso(2024, 0, 1), end: iso(2025, 0, 1) }, label: '2024' });
  });

  it('uses the same stretch, today included, while the period is going', () => {
    assert.deepEqual(comparison(month('2026-12-01'), now), { range: { start: iso(2026, 10, 1), end: iso(2026, 10, 26) }, label: 'Nov 1–25' });
    assert.deepEqual(comparison(year('2026-01-01'), now), { range: { start: iso(2025, 0, 1), end: iso(2025, 11, 26) }, label: '1 Jan–25 Dec 2025' });
  });

  it('stops at the end of a shorter month or February', () => {
    assert.deepEqual(comparison(month('2026-12-01'), new Date(2026, 11, 31)), { range: { start: iso(2026, 10, 1), end: iso(2026, 11, 1) }, label: 'Nov 1–30' });
    assert.equal(comparison(year('2028-01-01'), new Date(2028, 1, 29)).range.end, iso(2027, 2, 1));
  });
});
