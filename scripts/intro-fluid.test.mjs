import assert from 'node:assert/strict';
import test from 'node:test';
import { COVER_HANDOFF, INTRO_DURATION, fluidEdge, fluidPath } from '../lib/intro-fluid.mjs';

const aspects = [0.35, 390 / 844, 1280 / 800, 2.4];

test('the yellow surface fully covers the page when the white cover is removed', () => {
  for (const aspect of aspects) {
    assert.ok(fluidEdge(COVER_HANDOFF, aspect).every(point => point.y < -40));
    assert.ok(fluidEdge(COVER_HANDOFF, aspect, true).every(point => point.y > 1040));
  }
});

test('all liquid layers begin below the page and clear it before the intro is removed', () => {
  for (const aspect of aspects) {
    for (const layer of [0, 1, 2]) {
      assert.ok(fluidEdge(0, aspect, false, layer).every(point => point.y > 1000));
      assert.ok(fluidEdge(INTRO_DURATION, aspect, true, layer).every(point => point.y < -40));
      assert.doesNotMatch(fluidPath(INTRO_DURATION, aspect, layer), /NaN|Infinity/);
    }
  }
});

test('the surface changes shape over time instead of translating as one fixed shape', () => {
  for (const trailing of [false, true]) {
    const start = trailing ? 1600 : 700;
    const first = fluidEdge(start, 1.6, trailing);
    const second = fluidEdge(start + 200, 1.6, trailing);
    const displacement = first.map((point, index) => second[index].y - point.y);
    assert.ok(Math.max(...displacement) - Math.min(...displacement) > 50);
  }
});
