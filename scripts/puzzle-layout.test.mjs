import assert from 'node:assert/strict';
import test from 'node:test';
import { referencePieces as pieces } from '../lib/reference-puzzle.js';
import { puzzleStack, spreadPuzzle } from '../lib/puzzle-layout.js';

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
  assert.notEqual(stack[0].tiltX, 0);
  assert.equal(JSON.stringify({ layout, overlap }), before);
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
