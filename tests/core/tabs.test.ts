import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isTabRoot, pathOf, rubberBand, slotOfTab, swipeOutcome, tabAtSlot, tabIndexOf } from '../../src/core/tabs';

describe('tabs', () => {
  it('finds the tab of main pages and their sub pages', () => {
    assert.equal(tabIndexOf('/'), 0);
    assert.equal(tabIndexOf('/insights'), 3);
    assert.equal(tabIndexOf('/settings'), -1);
    assert.equal(tabIndexOf('/activity/2026-12'), 1);
    assert.equal(tabIndexOf('/accounts'), -1);
    assert.equal(tabIndexOf('/activityx'), -1);
  });

  it('tells main pages from sub pages', () => {
    assert.equal(isTabRoot('/'), true);
    assert.equal(isTabRoot('/insights'), true);
    assert.equal(isTabRoot('/accounts'), false);
    assert.equal(isTabRoot('/transaction/new'), false);
    assert.equal(pathOf('/activity?review=1'), '/activity');
    assert.equal(pathOf('/#top'), '/');
  });

  it('leaves the middle of the bar to the add button', () => {
    assert.deepEqual([0, 1, 2, 3].map(slotOfTab), [0, 1, 3, 4]);
    assert.equal(slotOfTab(1.5), 2);
    assert.equal(slotOfTab(0.5), 0.5);
    assert.deepEqual([0.2, 1.9, 2.4, 2.6, 3.1, 4.9].map(tabAtSlot), [0, 1, 1, 2, 2, 3]);
    assert.deepEqual([-1, 9].map(tabAtSlot), [0, 3]);
  });

  it('rubber-bands ever less and never reaches the screen width', () => {
    assert.ok(rubberBand(100, 400) < 100);
    assert.ok(rubberBand(10_000, 400) < 400);
    assert.equal(rubberBand(-100, 400), -rubberBand(100, 400));
    assert.equal(rubberBand(0, 400), 0);
  });

  it('opens the neighbouring tab after a long enough swipe or a flick', () => {
    const base = { width: 400, index: 2, velocity: 0 };
    assert.equal(swipeOutcome({ ...base, offset: -150 }), 1);
    assert.equal(swipeOutcome({ ...base, offset: 150 }), -1);
    assert.equal(swipeOutcome({ ...base, offset: -100 }), 0);
    assert.equal(swipeOutcome({ ...base, offset: -40, velocity: -0.6 }), 1);
    assert.equal(swipeOutcome({ ...base, offset: -10, velocity: -0.6 }), 0);
  });

  it('stays put past the ends and when flicked back', () => {
    assert.equal(swipeOutcome({ width: 400, index: 0, offset: 300, velocity: 0 }), 0);
    assert.equal(swipeOutcome({ width: 400, index: 3, offset: -300, velocity: 0 }), 0);
    assert.equal(swipeOutcome({ width: 400, index: 2, offset: -200, velocity: 0.6 }), 0);
  });
});
