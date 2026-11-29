import assert from 'node:assert/strict';
import test from 'node:test';
import { createPuzzleBodies, stepPuzzleMotion } from '../lib/puzzle-physics.js';

function scene(top = [0, 0]) {
  const pieces = [0, 1, 2].map(index => ({ index, box: { x: 0, y: 0, width: 100, height: 100 },
    outline: [[0, 0], [100, 0], [100, 100], [0, 100]] }));
  const layout = { pieces: [[200, 200], [200 + top[0], 200 + top[1]], [600, 200]].map(([x, y]) => ({ x, y, rotation: 0 })) };
  return { pieces, layout, bodies: createPuzzleBodies(pieces), order: [0, 1, 2], flipped: new Set() };
}
function pull(state, duration, distance = 160, hz = 60) {
  const frames = Math.round(duration * hz);
  for (let frame = 1; frame <= frames; frame++) stepPuzzleMotion({ ...state,
    grab: { index: 0, x: distance * frame / frames, y: 0 }, dt: 1 / hz });
}

test('a slow pull transfers friction, while a quick pull slips free', () => {
  const slow = scene(), fast = scene();
  pull(slow, 3); pull(fast, .15);
  assert.ok(slow.bodies[1].x > 100 && slow.bodies[1].x < 158);
  assert.ok(fast.bodies[1].x < 10);
  assert.equal(fast.bodies[0].x, 160);
  assert.equal(fast.bodies[2].x, 0);
});

test('a separated piece no longer chases its former support', () => {
  const state = scene();
  pull(state, .15);
  const before = state.bodies[1].x;
  for (let frame = 0; frame < 90; frame++) stepPuzzleMotion({ ...state,
    grab: { index: 0, x: 160 + frame * 3, y: 0 }, dt: 1 / 60 });
  assert.ok(Math.abs(state.bodies[1].x - before) < 2);
});

test('off-center friction can pivot a piece instead of translating it as a group', () => {
  const state = scene([30, 25]);
  pull(state, .5, 70);
  assert.ok(Math.abs(state.bodies[1].angle) > .1);
  assert.ok(state.bodies[1].x < state.bodies[0].x - 10);
});

test('released pieces coast briefly and come to rest', () => {
  const state = scene();
  state.bodies[2].vx = 80; state.bodies[2].omega = .4;
  let result;
  for (let frame = 0; frame < 180; frame++) result = stepPuzzleMotion({ ...state, dt: 1 / 60 });
  assert.ok(state.bodies[2].x > 2 && state.bodies[2].x < 30);
  assert.equal(state.bodies[2].vx, 0);
  assert.equal(state.bodies[2].omega, 0);
  assert.equal(result.moving, false);
});

test('drops beyond the original formation stay where they are placed', () => {
  for (const [x, y] of [[-800, 0], [0, -450], [-800, -450], [800, 450]]) {
    const state = scene();
    const grab = { index: 2, x, y };
    stepPuzzleMotion({ ...state, grab, dt: 1 / 60 });
    // Hold still before letting go, so the drop has no throw velocity.
    stepPuzzleMotion({ ...state, grab, dt: 1 / 60 });
    for (let frame = 0; frame < 120; frame++) stepPuzzleMotion({ ...state, dt: 1 / 60 });
    assert.equal(state.bodies[2].x, x);
    assert.equal(state.bodies[2].y, y);
  }
});

test('momentum outside the formation settles continuously without a boundary jump', () => {
  const state = scene();
  Object.assign(state.bodies[2], { x: -800, y: -450, vx: -80, vy: -50 });
  for (let frame = 0; frame < 120; frame++) {
    const { x, y } = state.bodies[2];
    stepPuzzleMotion({ ...state, dt: 1 / 60 });
    assert.ok(Math.hypot(state.bodies[2].x - x, state.bodies[2].y - y) < 2);
  }
  assert.ok(state.bodies[2].x < -800);
  assert.ok(state.bodies[2].y < -450);
  assert.equal(state.bodies[2].vx, 0);
  assert.equal(state.bodies[2].vy, 0);
});

test('motion stays consistent across frame rates', () => {
  const a = scene(), b = scene();
  pull(a, 1, 100, 60); pull(b, 1, 100, 120);
  assert.ok(Math.abs(a.bodies[1].x - b.bodies[1].x) < 2);
});

test('grabbing the top leaves the lower piece free from any drag constraint', () => {
  const state = scene();
  for (let frame = 1; frame <= 10; frame++) stepPuzzleMotion({ ...state,
    grab: { index: 1, x: frame * 15, y: 0 }, dt: 1 / 60 });
  assert.ok(Math.abs(state.bodies[0].x) < .01);
  assert.equal(state.bodies[1].x, 150);
});
