import { puzzleStackVisual } from './puzzle-layout.js';

// A short, frame-rate-independent response filters uneven pointer events
// without overshooting the hand or giving the piece a long, elastic tether.
export function followPuzzlePointer(grab, target, dt) {
  const blend = 1 - Math.exp(-dt / .022);
  for (const axis of ['x', 'y']) {
    grab[axis] += (target[axis] - grab[axis]) * blend;
    if (Math.abs(target[axis] - grab[axis]) < .08) grab[axis] = target[axis];
  }
  return Math.hypot(target.x - grab.x, target.y - grab.y) < .15;
}

export function settlePuzzleStack(pieces, target, previous, dt) {
  const blend = 1 - Math.exp(-dt / .055);
  let moving = false;
  const stack = Object.fromEntries(pieces.map(piece => {
    const surface = target[piece.index];
    const before = previous?.[piece.index]?.plane || surface.plane;
    const plane = {};
    for (const axis of ['height', 'x', 'y']) {
      const difference = surface.plane[axis] - before[axis];
      const tolerance = axis === 'height' ? .015 : .00015;
      plane[axis] = Math.abs(difference) <= tolerance ? surface.plane[axis] : before[axis] + difference * blend;
      if (Math.abs(difference) > tolerance) moving = true;
    }
    return [piece.index, puzzleStackVisual(piece, surface, plane)];
  }));
  return { stack, moving };
}
