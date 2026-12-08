import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { projectMomentum, sheetShouldClose } from '../../src/core/sheet';

describe('sheet', () => {
  it('projects momentum the way an iOS scroll view coasts', () => {
    assert.equal(projectMomentum(0), 0);
    assert.ok(Math.abs(projectMomentum(1) - 499) < 1e-9);
    assert.ok(projectMomentum(-1) < 0);
  });

  it('closes on a long drag or a quick flick, and not on a slow short drag', () => {
    const height = 800;
    assert.equal(sheetShouldClose({ offset: 450, velocity: 0, height }), true);
    assert.equal(sheetShouldClose({ offset: 300, velocity: 0, height }), false);
    assert.equal(sheetShouldClose({ offset: 60, velocity: 0.8, height }), true);
    assert.equal(sheetShouldClose({ offset: 60, velocity: 0.2, height }), false);
  });

  it('stays open when flicked back up or never pulled down', () => {
    assert.equal(sheetShouldClose({ offset: 450, velocity: -0.5, height: 800 }), false);
    assert.equal(sheetShouldClose({ offset: 0, velocity: 2, height: 800 }), false);
  });
});
