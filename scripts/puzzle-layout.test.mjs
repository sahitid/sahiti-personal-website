import assert from 'node:assert/strict';
import test from 'node:test';
import { referencePieces as pieces } from '../lib/reference-puzzle.js';
import { CARD_THICKNESS, puzzleStack, spreadPuzzle, supportedStack } from '../lib/puzzle-layout.js';

const layout = spreadPuzzle(pieces);
const order = pieces.map(piece => piece.index);
const flipped = new Set([0, 1, 2, 4, 7, 8, 10, 13, 14, 15, 18, 19, 21, 26, 29, 31]);
const overlap = { 0: {
  x: layout.pieces[1].x - layout.pieces[0].x + 25,
  y: layout.pieces[1].y - layout.pieces[0].y + 20,
} };

test('initial scatter has no stacks, with either face showing, and retains every piece size', () => {
  for (const faces of [new Set(), flipped, new Set(order)]) {
    const stack = puzzleStack(pieces, layout, {}, faces, order);
    assert.ok(Object.values(stack).every(piece => piece.depth === 0));
  }
  layout.pieces.forEach((piece, index) => {
    assert.equal(piece.width, pieces[index].box.width);
    assert.equal(piece.height, pieces[index].box.height);
  });
});

test('an overlapping drop rests on the lower piece without changing any coordinates', () => {
  const before = JSON.stringify({ layout, overlap });
  const stack = puzzleStack(pieces, layout, overlap, flipped, [...order.slice(1), 0]);
  assert.equal(stack[0].depth, 1);
  assert.equal(stack[1].depth, 0);
  assert.ok(stack[0].order > stack[1].order);
  assert.ok(stack[0].height > 0);
  assert.equal(JSON.stringify({ layout, overlap }), before);
});

// Rectangular samples make the expected physical support planes unambiguous.
function plates(positions) {
  const pieces = positions.map((_, index) => ({ index,
    box: { x: 0, y: 0, width: 100, height: 100 },
    outline: [[0, 0], [100, 0], [100, 100], [0, 100]],
  }));
  const layout = { pieces: positions.map(([x, y]) => ({ x, y, rotation: 0 })) };
  return { pieces, layout, order: pieces.map(p => p.index) };
}

test('an overhanging plate touches the table at one edge and rests on the supporting edge', () => {
  const { pieces, layout, order } = plates([[0, 0], [80, 0]]);
  const top = puzzleStack(pieces, layout, {}, new Set(), order)[1];
  const height = x => top.height + top.plane.x * (x - top.center[0]);
  assert.ok(Math.abs(height(180)) < .001);
  assert.ok(Math.abs(height(100) - CARD_THICKNESS) < .001);
  assert.ok(top.tiltY > 0);
  assert.ok(top.shadow.max > top.shadow.min + CARD_THICKNESS);
});

test('broad support stays flat, and two supports form a level bridge', () => {
  for (const positions of [[[0, 0], [10, 10]], [[0, 0], [160, 0], [80, 0]]]) {
    const { pieces, layout, order } = plates(positions);
    const top = puzzleStack(pieces, layout, {}, new Set(), order)[order.at(-1)];
    assert.ok(Math.abs(top.height - CARD_THICKNESS) < .001);
    assert.ok(Math.abs(top.tiltX) < .001 && Math.abs(top.tiltY) < .001);
  }
});

test('a piece inherits the height of its tilted support without cutting through it', () => {
  const { pieces, layout, order } = plates([[0, 0], [80, 0], [150, 0]]);
  const stack = puzzleStack(pieces, layout, {}, new Set(), order);
  for (const x of [150, 180]) {
    const lower = stack[1].height + stack[1].plane.x * (x - stack[1].center[0]);
    const upper = stack[2].height + stack[2].plane.x * (x - stack[2].center[0]);
    assert.ok(upper >= lower + CARD_THICKNESS - .001);
  }
});

test('lifting a support lets the piece above settle onto the table', () => {
  const { pieces, layout, order } = plates([[0, 0], [80, 0]]);
  const stack = puzzleStack(pieces, layout, {}, new Set(), order, 0);
  assert.equal(stack[1].height, 0);
  assert.equal(stack[1].depth, 0);
});

test('lifting the bottom carries the supported layers, while lifting the top moves only that piece', () => {
  const { pieces, layout, order } = plates([[0, 0], [0, 0], [80, 0], [280, 0]]);
  const stack = puzzleStack(pieces, layout, {}, new Set(), order);
  assert.deepEqual(stack[1].supports, [0]);
  assert.deepEqual(stack[2].supports, [1]);
  assert.deepEqual([...supportedStack(stack, 0)], [0, 1, 2]);
  assert.deepEqual([...supportedStack(stack, 1)], [1, 2]);
  assert.deepEqual([...supportedStack(stack, 2)], [2]);
  assert.deepEqual([...supportedStack(stack, 3)], [3]);
  const carried = supportedStack(stack, 0);
  const heldStack = puzzleStack(pieces, layout, {}, new Set(), order, carried);
  assert.deepEqual(heldStack[2].supports, [1]);
});

test('picking up the lower piece reverses the stack, and moving apart removes the lift', () => {
  const stack = puzzleStack(pieces, layout, overlap, flipped, [...order.filter(index => index !== 1), 1]);
  assert.equal(stack[1].depth, 1);
  assert.equal(stack[0].depth, 0);
  assert.ok(stack[1].order > stack[0].order);
  const separated = puzzleStack(pieces, layout, { 0: { x: -500, y: 0 } }, flipped, order);
  assert.equal(separated[0].depth, 0);
  assert.equal(separated[0].tiltX, 0);
  assert.equal(separated[0].tiltY, 0);
});
