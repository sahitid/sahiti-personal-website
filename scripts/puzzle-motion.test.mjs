import assert from 'node:assert/strict';
import test from 'node:test';
import { puzzleStack } from '../lib/puzzle-layout.js';
import { followPuzzlePointer, settlePuzzleStack } from '../lib/puzzle-motion.js';

const pieces = [0, 1].map(index => ({ index, box: { x: 0, y: 0, width: 100, height: 100 },
  outline: [[0, 0], [100, 0], [100, 100], [0, 100]] }));
const layout = { pieces: [{ x: 100, y: 100, rotation: 0 }, { x: 180, y: 100, rotation: 0 }] };
const solve = offsets => puzzleStack(pieces, layout, offsets, new Set(), [0, 1]);

test('uneven pointer updates converge promptly without overshooting, including on reversal', () => {
  const grab = { x: 0, y: 0 };
  for (const target of [{ x: 100, y: 60 }, { x: -50, y: -80 }]) {
    const start = { ...grab };
    for (let frame = 0; frame < 12; frame++) {
      followPuzzlePointer(grab, target, 1 / 60);
      for (const axis of ['x', 'y']) {
        assert.ok(grab[axis] >= Math.min(start[axis], target[axis]));
        assert.ok(grab[axis] <= Math.max(start[axis], target[axis]));
      }
      if (frame === 5) assert.ok(Math.hypot(grab.x - target.x, grab.y - target.y) < 3);
    }
    assert.deepEqual(grab, target);
  }
});

test('pointer and stack smoothing have the same response at 60 and 120 Hz', () => {
  const target = solve({}), initial = solve({ 0: { x: -200, y: 0 } });
  const samples = [60, 120].map(hz => {
    const grab = { x: 0, y: 0 };
    let view = initial;
    for (let frame = 0; frame < hz / 10; frame++) {
      followPuzzlePointer(grab, { x: 100, y: -80 }, 1 / hz);
      view = settlePuzzleStack(pieces, target, view, 1 / hz).stack;
    }
    return { grab, plane: view[1].plane };
  });
  for (const key of ['x', 'y']) assert.ok(Math.abs(samples[0].grab[key] - samples[1].grab[key]) < 1e-8);
  for (const key of ['x', 'y', 'height']) assert.ok(Math.abs(samples[0].plane[key] - samples[1].plane[key]) < 1e-8);
});

test('a lost support eases the tilt and shadow down together without bouncing', () => {
  let view = solve({});
  const target = solve({ 0: { x: -200, y: 0 } });
  const original = view[1].height;
  let result;
  for (let frame = 0; frame < 60; frame++) {
    result = settlePuzzleStack(pieces, target, view, 1 / 60);
    assert.ok(result.stack[1].height >= 0 && result.stack[1].height <= view[1].height);
    assert.ok(result.stack[1].shadow.max <= view[1].shadow.max + 1e-8);
    if (frame === 0) assert.ok(result.stack[1].height > original / 2);
    view = result.stack;
  }
  assert.equal(view[1].height, 0);
  assert.equal(view[1].tiltY, 0);
  assert.equal(view[1].shadow.max, 0);
  assert.equal(result.moving, false);
});

test('settling visuals do not change the physical contact solution or either piece position', () => {
  const initial = solve({ 0: { x: -200, y: 0 } }), target = solve({});
  const snapshot = JSON.stringify(target);
  const { stack } = settlePuzzleStack(pieces, target, initial, 1 / 60);
  assert.equal(JSON.stringify(target), snapshot);
  assert.deepEqual(stack[1].center, target[1].center);
  assert.deepEqual(stack[1].contacts, target[1].contacts);
  assert.ok(stack[1].height < target[1].height);
  assert.deepEqual(stack[0].plane, target[0].plane);
});
