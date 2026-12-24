import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DIAL_REST_PX, dialAt, dialStep, dialTravel } from '../../src/core/template-dial';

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
    assert.equal(dialAt(DIAL_REST_PX + 1.5 * 40, 40, 3).position, 1);
    assert.equal(dialAt(DIAL_REST_PX + 9 * 40, 40, 3).position, 2);
  });

  it('puts templates closer together when there are many, within reason', () => {
    assert.equal(dialStep(2, 350), 46);
    assert.ok(DIAL_REST_PX + dialStep(10, 350) * 10 <= 350);
    assert.equal(dialStep(100, 350), 22);
    assert.equal(dialStep(0, 350), 46);
  });
});
