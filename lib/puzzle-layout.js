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

// A piece can pass over its neighbors while being dragged. An occupied drop
// returns it to its last free position so the resting layout never overlaps.
export function puzzleDrop(index, desired, previous, layout, offsets) {
  const piece = footprint(layout.pieces[index]);
  const next = {
    x: Math.max(-piece.x, Math.min(desired.x, layout.width - piece.x - piece.width)),
    y: Math.max(-piece.y, Math.min(desired.y, layout.height - piece.y - piece.height)),
  };
  const left = piece.x + next.x;
  const top = piece.y + next.y;
  const clearance = 4;
  const occupied = layout.pieces.some((other, otherIndex) => {
    if (otherIndex === index) return false;
    const offset = offsets[otherIndex] || { x: 0, y: 0 };
    const bounds = footprint(other, offset);
    return left < bounds.x + bounds.width + clearance && left + piece.width + clearance > bounds.x
      && top < bounds.y + bounds.height + clearance && top + piece.height + clearance > bounds.y;
  });
  return occupied ? previous : next;
}
