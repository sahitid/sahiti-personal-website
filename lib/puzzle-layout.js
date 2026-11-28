const variation = seed => (Math.sin(seed * 127.1 + 311.7) * 43758.5453 % 1 + 1) % 1 * 2 - 1;

function footprint(piece, offset = { x: 0, y: 0 }) {
  return { x: piece.x + piece.footprint.x + offset.x, y: piece.y + piece.footprint.y + offset.y,
    width: piece.footprint.width, height: piece.footprint.height };
}

// Start close to the original arrangement, then gently separate neighbors.
// Small, repeatable offsets and rotations keep it loose rather than a grid.
export function spreadPuzzle(pieces, gap = 10, padding = 12) {
  const placed = pieces.map(({ index, box, body, outline }) => {
    const rotation = variation(index + 1) * 4;
    const angle = rotation * Math.PI / 180;
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    // Enclose both faces, so double-clicking cannot create a new overlap.
    const points = outline.flatMap(([x, y]) => [x, 2 * cx - x].map(px => [
      Math.cos(angle) * (px - cx) - Math.sin(angle) * (y - cy),
      Math.sin(angle) * (px - cx) + Math.cos(angle) * (y - cy),
    ]));
    const left = Math.min(...points.map(point => point[0])) - 3;
    const top = Math.min(...points.map(point => point[1])) - 3;
    const right = Math.max(...points.map(point => point[0])) + 3;
    const bottom = Math.max(...points.map(point => point[1])) + 3;
    return {
      x: box.x + (body.x + body.width / 2) * .22 + variation(index + 41) * 14,
      y: box.y + (body.y + body.height / 2) * .22 + variation(index + 83) * 14,
      width: box.width, height: box.height, rotation,
      footprint: { x: box.width / 2 + left, y: box.height / 2 + top, width: right - left, height: bottom - top },
    };
  });
  for (let pass = 0; pass < 300; pass++) {
    let collisions = 0;
    for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) {
      const a = footprint(placed[i]);
      const b = footprint(placed[j]);
      const overlapX = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) + gap;
      const overlapY = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) + gap;
      if (overlapX <= 0 || overlapY <= 0) continue;
      collisions++;
      const horizontal = pieces[i].row === pieces[j].row || (pieces[i].col !== pieces[j].col && overlapX < overlapY);
      const axis = horizontal ? 'x' : 'y';
      const size = horizontal ? 'width' : 'height';
      const direction = a[axis] + a[size] / 2 < b[axis] + b[size] / 2 ? -1 : 1;
      const distance = ((horizontal ? overlapX : overlapY) + .1) / 2;
      placed[i][axis] += direction * distance;
      placed[j][axis] -= direction * distance;
    }
    if (!collisions) break;
  }
  const bounds = placed.map(piece => footprint(piece));
  const left = Math.min(...bounds.map(piece => piece.x));
  const top = Math.min(...bounds.map(piece => piece.y));
  return {
    width: Math.max(...bounds.map(piece => piece.x + piece.width)) - left + padding * 2,
    height: Math.max(...bounds.map(piece => piece.y + piece.height)) - top + padding * 2,
    pieces: placed.map(piece => ({ ...piece, x: piece.x - left + padding, y: piece.y - top + padding })),
  };
}

// The stack affects only depth and paint order, never the drop coordinates.
// Use the actual (possibly flipped) outlines so sockets and empty corners do
// not act like solid rectangular cards when deciding whether a piece rests on another.
export function puzzleStack(pieces, layout, offsets, flipped, order) {
  const shapes = pieces.map(({ index, box, outline }) => {
    const position = layout.pieces[index];
    const offset = offsets[index] || { x: 0, y: 0 };
    const angle = position.rotation * Math.PI / 180;
    const points = outline.filter((_, sample) => sample % 25 % 6 === 0).map(([x, y]) => {
      const dx = (x - box.x - box.width / 2) * (flipped.has(index) ? -1 : 1);
      const dy = y - box.y - box.height / 2;
      return [position.x + offset.x + box.width / 2 + Math.cos(angle) * dx - Math.sin(angle) * dy,
        position.y + offset.y + box.height / 2 + Math.sin(angle) * dx + Math.cos(angle) * dy];
    });
    return { points, left: Math.min(...points.map(p => p[0])), right: Math.max(...points.map(p => p[0])),
      top: Math.min(...points.map(p => p[1])), bottom: Math.max(...points.map(p => p[1])) };
  });
  const stack = {};
  order.forEach((index, layer) => {
    const shape = shapes[index];
    let support;
    for (const underneath of order.slice(0, layer)) {
      if (support !== undefined && stack[underneath].depth < stack[support].depth) continue;
      if (outlinesOverlap(shape, shapes[underneath])) support = underneath;
    }
    const base = shapes[support];
    const clampTilt = value => Math.max(-1.6, Math.min(1.6, value));
    stack[index] = {
      order: layer, depth: base ? stack[support].depth + 1 : 0,
      tiltX: base ? clampTilt((base.top + base.bottom - shape.top - shape.bottom) / (shape.bottom - shape.top)) : 0,
      tiltY: base ? clampTilt((shape.left + shape.right - base.left - base.right) / (shape.right - shape.left)) : 0,
    };
  });
  return stack;
}

function outlinesOverlap(a, b) {
  if (a.left >= b.right || b.left >= a.right || a.top >= b.bottom || b.top >= a.bottom) return false;
  if (a.points.some(point => pointInside(point, b.points)) || b.points.some(point => pointInside(point, a.points))) return true;
  const side = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return a.points.some((p, i) => {
    const q = a.points[(i + 1) % a.points.length];
    return b.points.some((r, j) => {
      const s = b.points[(j + 1) % b.points.length];
      return side(p, q, r) * side(p, q, s) < 0 && side(r, s, p) * side(r, s, q) < 0;
    });
  });
}

function pointInside([x, y], polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
