import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { addDays, addMonths, atDate, daysBetween, formatLocalDate, isLocalDate, parseLocalDate } from '../../src/core/local-date';

describe('local dates', () => {
  it('recognises real calendar dates only', () => {
    assert.equal(isLocalDate('2026-02-28'), true);
    assert.equal(isLocalDate('2028-02-29'), true);
    assert.equal(isLocalDate('2026-02-29'), false);
    assert.equal(isLocalDate('2026-13-01'), false);
    assert.equal(isLocalDate('12/02/2026'), false);
    assert.throws(() => parseLocalDate('nope'));
  });
  it('round-trips through a Date', () => {
    assert.equal(formatLocalDate(parseLocalDate('2026-12-09')), '2026-12-09');
  });
  it('adds months, using the last day when the day does not exist', () => {
    assert.equal(addMonths('2026-01-31', 1), '2026-02-28');
    assert.equal(addMonths('2026-11-30', 3), '2027-02-28');
    assert.equal(addMonths('2026-12-15', 1), '2027-01-15');
    assert.equal(addMonths('2026-03-31', -1), '2026-02-28');
  });
  it('adds days across month and year ends', () => {
    assert.equal(addDays('2026-12-29', 7), '2027-01-05');
  });
  it('counts whole days between dates', () => {
    assert.equal(daysBetween('2026-12-11', '2026-12-14'), 3);
    assert.equal(daysBetween('2026-12-11', '2026-12-09'), -2);
    assert.equal(daysBetween('2026-03-28', '2026-03-30'), 2);
  });
});

describe('atDate', () => {
  it('moves a time to another day and keeps the clock time', () => {
    const moved = atDate('2026-12-20', new Date(2026, 11, 25, 18, 45, 30));
    assert.deepEqual([moved.getMonth(), moved.getDate(), moved.getHours(), moved.getMinutes()], [11, 20, 18, 45]);
  });
});
