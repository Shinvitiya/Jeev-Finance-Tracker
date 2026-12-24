import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DIAL_REST_PX, dialAt, dialFollow, dialSettle, dialStep, dialTravel } from '../../src/core/template-dial';

describe('template dial', () => {
  it('counts sliding up and left, not down or right', () => {
    assert.equal(dialTravel(0, -40), 40);
    assert.equal(dialTravel(-30, -40), 50);
    assert.equal(dialTravel(30, 40), 0);
  });

  it('picks nothing at the button, so going back cancels', () => {
    assert.equal(dialAt(0, 40, 3).index, null);
    assert.equal(dialAt(DIAL_REST_PX - 1, 40, 3).index, null);
    assert.equal(dialAt(200, 40, 0).index, null);
  });

  it('goes through the templates one step at a time and stops at the last', () => {
    const at = (steps: number) => dialAt(DIAL_REST_PX + steps * 40, 40, 3).index;
    assert.deepEqual([0, 0.9, 1.1, 1.9, 2.1, 2.9, 9].map(at), [0, 0, 1, 1, 2, 2, 2]);
  });

  it('rests exactly on a template in the middle of its step', () => {
    assert.ok(Math.abs(dialAt(DIAL_REST_PX + 1.5 * 40, 40, 3).position - 1) < 1e-9);
    assert.ok(Math.abs(dialAt(DIAL_REST_PX + 9 * 40, 40, 3).position - 2) < 1e-9);
  });

  it('turns smoothly with an even slide: always onward, never in jumps', () => {
    const positions = Array.from({ length: 160 }, (_, px) => dialAt(DIAL_REST_PX + px, 40, 5).position);
    const moves = positions.slice(1).map((p, i) => p - positions[i]);
    assert.ok(Math.min(...moves) > 0);
    assert.ok(Math.max(...moves) < 2 * Math.min(...moves));
  });

  it('keeps a template picked until the finger is clearly past it', () => {
    const halfway = DIAL_REST_PX + 40;
    assert.equal(dialAt(halfway + 1, 40, 3, 0).index, 0);
    assert.equal(dialAt(halfway + 5, 40, 3, 0).index, 1);
    assert.equal(dialAt(halfway - 1, 40, 3, 1).index, 1);
  });

  it('comes to rest on a template, further on after a flick', () => {
    assert.equal(dialSettle(1.3, 0, 6), 1);
    assert.equal(dialSettle(1.3, 10, 6), 3);
    assert.equal(dialSettle(4.6, 40, 6), 5);
    assert.equal(dialSettle(0.2, -40, 6), 0);
  });

  it('follows at the same pace whatever the frame rate, and arrives', () => {
    const target = { position: 1, held: true };
    const start = { position: 0, velocity: 3 };
    const oneFrame = dialFollow(start, target, 16);
    const twoFrames = dialFollow(dialFollow(start, target, 8), target, 8);
    assert.ok(Math.abs(oneFrame.position - twoFrames.position) < 1e-9);
    assert.ok(Math.abs(oneFrame.velocity - twoFrames.velocity) < 1e-9);
    assert.deepEqual(dialFollow({ position: 0.9999, velocity: 0 }, target, 16), { position: 1, velocity: 0 });
  });

  it('carries on at the speed of the finger that let go, without a lurch', () => {
    const speed = 4;
    let motion = { position: 1, velocity: speed };
    const target = { position: dialSettle(1, speed, 6), held: false };
    let fastest = 0;
    for (let frame = 0; frame < 60; frame++) {
      const next = dialFollow(motion, target, 16);
      if (frame === 0) assert.ok(Math.abs((next.position - motion.position) / 0.016 - speed) < speed * 0.25);
      fastest = Math.max(fastest, (next.position - motion.position) / 0.016);
      motion = next;
    }
    assert.ok(fastest < speed * 1.5);
    assert.deepEqual(motion, { position: 2, velocity: 0 });
  });

  it('puts templates closer together when there are many, within reason', () => {
    assert.equal(dialStep(2, 350), 46);
    assert.ok(DIAL_REST_PX + dialStep(10, 350) * 10 <= 350);
    assert.equal(dialStep(100, 350), 22);
    assert.equal(dialStep(0, 350), 46);
  });
});
