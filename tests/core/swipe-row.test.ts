import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { framesDuration, ROW_OPEN_PX, rowEndsOpen, rowOffset, settleFrames } from '../../src/core/swipe-row';

describe('dragging a row', () => {
  it('follows the finger until the bin shows, then resists, and never goes left', () => {
    assert.equal(rowOffset(-40), 0);
    assert.equal(rowOffset(30), 30);
    assert.equal(rowOffset(ROW_OPEN_PX), ROW_OPEN_PX);
    const past = [100, 160, 240, 380].map(rowOffset);
    for (let i = 1; i < past.length; i += 1) assert.ok(past[i] > past[i - 1]);
    assert.ok(rowOffset(380) < ROW_OPEN_PX + 60);
  });

  it('ends where it was heading', () => {
    assert.equal(rowEndsOpen(20, 0), false);
    assert.equal(rowEndsOpen(50, 0), true);
    assert.equal(rowEndsOpen(20, 0.6), true);
    assert.equal(rowEndsOpen(70, -0.6), false);
  });
});

describe('settling', () => {
  it('starts where the finger left it and ends exactly in place, in well under half a second', () => {
    for (const [from, to, velocity] of [[40, ROW_OPEN_PX, 0], [50, 0, -1], [10, ROW_OPEN_PX, 1.5], [90, ROW_OPEN_PX, 0]]) {
      const frames = settleFrames(from, to, velocity);
      assert.equal(frames[0], from);
      assert.equal(frames.at(-1), to);
      assert.ok(framesDuration(frames) < 500, `${framesDuration(frames)}ms`);
    }
  });

  it('carries on at the finger\'s speed', () => {
    const frames = settleFrames(20, ROW_OPEN_PX, 1);
    const firstStep = frames[1] - frames[0];
    assert.ok(firstStep > 12 && firstStep < 22, `${firstStep}`);
  });

  it('does not bounce when let go still', () => {
    const frames = settleFrames(40, ROW_OPEN_PX);
    for (let i = 1; i < frames.length; i += 1) assert.ok(frames[i] >= frames[i - 1] && frames[i] <= ROW_OPEN_PX);
  });

  it('stays put when already there', () => assert.deepEqual(settleFrames(0, 0), [0, 0]));
});
