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

// Keep the dragged piece where it was released. If that spot is occupied,
// move only the displaced neighbors to their nearest free space instead of
// rejecting the drag. Space outside the original arrangement is usable too.
export function puzzleDrop(index, desired, layout, offsets) {
  const result = { ...offsets, [index]: desired };
  const moved = footprint(layout.pieces[index], desired);
  const vacated = footprint(layout.pieces[index], offsets[index]);
  const overlaps = (a, b) => a.x < b.x + b.width + 4 && a.x + a.width + 4 > b.x
    && a.y < b.y + b.height + 4 && a.y + a.height + 4 > b.y;
  const occupied = [moved];
  const displaced = [];
  layout.pieces.forEach((piece, otherIndex) => {
    if (otherIndex === index) return;
    const bounds = footprint(piece, offsets[otherIndex]);
    if (overlaps(bounds, moved)) displaced.push({ piece, otherIndex, bounds });
    else occupied.push(bounds);
  });
  for (const { piece, otherIndex, bounds } of displaced) {
    const xs = [bounds.x, vacated.x, ...occupied.flatMap(b => [b.x - bounds.width - 4.1, b.x + b.width + 4.1])];
    const ys = [bounds.y, vacated.y, ...occupied.flatMap(b => [b.y - bounds.height - 4.1, b.y + b.height + 4.1])];
    let nearest;
    let distance = Infinity;
    for (const x of xs) for (const y of ys) {
      if (x < 0 || y < 0) continue;
      const delta = (x - bounds.x) ** 2 + (y - bounds.y) ** 2;
      if (delta >= distance) continue;
      const candidate = { ...bounds, x, y };
      if (occupied.some(b => overlaps(candidate, b))) continue;
      nearest = candidate;
      distance = delta;
    }
    result[otherIndex] = { x: nearest.x - piece.x - piece.footprint.x, y: nearest.y - piece.y - piece.footprint.y };
    occupied.push(nearest);
  }
  return result;
}
