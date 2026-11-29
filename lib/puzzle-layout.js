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

// Rigid cardboard plates settle at the lowest plane their center of mass can
// reach without passing through the table or any piece below them.
export const CARD_THICKNESS = 3.6;
const MAX_SLOPE = .22;
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
const subtract = (a, b) => [a[0] - b[0], a[1] - b[1]];

export function puzzleStack(pieces, layout, offsets, flipped, order, heldPiece = null, { shadows = true, lift = 0 } = {}) {
  const held = heldPiece instanceof Set ? heldPiece : new Set(heldPiece === null ? [] : [heldPiece]);
  const shapes = pieces.map(({ index, box, outline }) => {
    const position = layout.pieces[index];
    const offset = offsets[index] || { x: 0, y: 0 };
    const angle = (position.rotation + (offset.angle || 0)) * Math.PI / 180;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const cx = position.x + offset.x + box.width / 2;
    const cy = position.y + offset.y + box.height / 2;
    const points = outline.filter((_, sample) => outline.length < 25 || sample % 25 % 6 === 0).map(([x, y]) => {
      const dx = (x - box.x - box.width / 2) * (flipped.has(index) ? -1 : 1);
      const dy = y - box.y - box.height / 2;
      return [cx + cos * dx - sin * dy, cy + sin * dx + cos * dy];
    });
    // Area centroid, rather than the bounding box center, keeps tabs from
    // making an otherwise evenly supported piece tip to one side.
    let area = 0, massX = 0, massY = 0;
    points.forEach((a, i) => {
      const b = points[(i + 1) % points.length];
      const weight = cross(a, b);
      area += weight; massX += (a[0] + b[0]) * weight; massY += (a[1] + b[1]) * weight;
    });
    const center = Math.abs(area) > .001 ? [massX / (3 * area), massY / (3 * area)] : [cx, cy];
    return { points, center, cx, cy, cos, sin,
      left: Math.min(...points.map(p => p[0])), right: Math.max(...points.map(p => p[0])),
      top: Math.min(...points.map(p => p[1])), bottom: Math.max(...points.map(p => p[1])) };
  });
  const stack = {};
  order.forEach((index, layer) => {
    const shape = shapes[index];
    const contacts = shape.points.map(([x, y]) => [x - shape.center[0], y - shape.center[1], 0]);
    const supports = [];
    const supportContacts = new Map();
    for (const underneath of order.slice(0, layer)) {
      if (!lift && held.has(underneath) && !held.has(index)) continue;
      const intersections = overlapPoints(shape, shapes[underneath]);
      if (!intersections.length) continue;
      supports.push(underneath);
      supportContacts.set(underneath, intersections);
      for (const [x, y] of intersections) {
        contacts.push([x - shape.center[0], y - shape.center[1],
          heightAt(stack[underneath], x, y) + CARD_THICKNESS]);
      }
    }
    const plane = supports.length ? restingPlane(contacts) : { x: 0, y: 0, height: 0 };
    if (held.has(index)) plane.height += lift;
    const localX = plane.x * shape.cos + plane.y * shape.sin;
    const localY = -plane.x * shape.sin + plane.y * shape.cos;
    const { box } = pieces[index];
    const originX = box.width / 2 + (shape.center[0] - shape.cx) * shape.cos + (shape.center[1] - shape.cy) * shape.sin;
    const originY = box.height / 2 - (shape.center[0] - shape.cx) * shape.sin + (shape.center[1] - shape.cy) * shape.cos;
    const result = { order: layer, depth: supports.length ? Math.max(...supports.map(i => stack[i].depth)) + 1 : 0,
      shape, overlaps: supports, center: shape.center, plane, height: plane.height, originX: originX / box.width * 100, originY: originY / box.height * 100,
      tiltX: Math.atan(localY) * 180 / Math.PI || 0, tiltY: -Math.atan(localX) * 180 / Math.PI || 0 };
    // Only actual contact carries weight; a piece underneath an overhang
    // with air between the surfaces must not pull that piece along.
    result.supports = supports.filter(underneath => supportContacts.get(underneath).some(([x, y]) =>
      Math.abs(heightAt(result, x, y) - heightAt(stack[underneath], x, y) - CARD_THICKNESS) < .02));
    result.contacts = result.supports.map(underneath => {
      const touching = supportContacts.get(underneath).filter(([x, y]) =>
        Math.abs(heightAt(result, x, y) - heightAt(stack[underneath], x, y) - CARD_THICKNESS) < .02);
      return { index: underneath, point: touching.reduce((sum, p) => [sum[0] + p[0] / touching.length, sum[1] + p[1] / touching.length], [0, 0]) };
    });
    const floor = shape.points.filter(([x, y]) => heightAt(result, x, y) < .02);
    if (floor.length) result.contacts.push({ index: null,
      point: floor.reduce((sum, p) => [sum[0] + p[0] / floor.length, sum[1] + p[1] / floor.length], [0, 0]) });
    if (!shadows) { stack[index] = result; return; }
    stack[index] = puzzleStackVisual(pieces[index], result);
  });
  return stack;
}

// Reuse the contact solve while letting the displayed tilt and shadow settle
// together. Physical contacts always use the unsmoothed support plane.
export function puzzleStackVisual(piece, surface, plane = surface.plane) {
  const { box } = piece, { shape } = surface;
  const localX = plane.x * shape.cos + plane.y * shape.sin;
  const localY = -plane.x * shape.sin + plane.y * shape.cos;
  const result = { ...surface, plane, height: plane.height,
    tiltX: Math.atan(localY) * 180 / Math.PI || 0,
    tiltY: -Math.atan(localX) * 180 / Math.PI || 0 };
  // A grounded shadow has a different gap at every edge. Project the
  // silhouette along the light, then fade/soften it toward its raised end.
  const localPoints = shape.points.map(([x, y]) => [
    box.x + box.width / 2 + (x - shape.cx) * shape.cos + (y - shape.cy) * shape.sin,
    box.y + box.height / 2 - (x - shape.cx) * shape.sin + (y - shape.cy) * shape.cos,
  ]);
  const heights = shape.points.map(([x, y]) => heightAt(result, x, y));
  const shadowPoints = localPoints.map(([x, y], i) => {
    const h = heights[i] + .9;
    return [x + h * (.45 * shape.cos + .65 * shape.sin), y + h * (-.45 * shape.sin + .65 * shape.cos)];
  });
  const low = heights.indexOf(Math.min(...heights)), high = heights.indexOf(Math.max(...heights));
  result.shadow = { path: `M ${shadowPoints.map(point => point.map(n => n.toFixed(2)).join(' ')).join(' L ')} Z`,
    low: localPoints[low], high: localPoints[high], min: heights[low], max: heights[high] };
  return result;
}

export function supportedStack(stack, index) {
  const carried = new Set([index]);
  Object.entries(stack).sort(([, a], [, b]) => a.order - b.order).forEach(([piece, state]) => {
    if (state.supports.some(support => carried.has(support))) carried.add(Number(piece));
  });
  return carried;
}

function heightAt(piece, x, y) {
  return piece.height + piece.plane.x * (x - piece.center[0]) + piece.plane.y * (y - piece.center[1]);
}

// A small convex feasibility solve. Each support contributes a half-plane in
// slope space; binary search finds the lowest non-intersecting resting plane.
function restingPlane(contacts) {
  function slopesAt(height) {
    let polygon = [[-MAX_SLOPE, -MAX_SLOPE], [MAX_SLOPE, -MAX_SLOPE], [MAX_SLOPE, MAX_SLOPE], [-MAX_SLOPE, MAX_SLOPE]];
    for (const [x, y, z] of contacts) {
      const next = [];
      for (let i = 0; i < polygon.length; i++) {
        const a = polygon[i], b = polygon[(i + 1) % polygon.length];
        const da = x * a[0] + y * a[1] + height - z;
        const db = x * b[0] + y * b[1] + height - z;
        if (da >= -1e-9) next.push(a);
        if ((da >= 0) !== (db >= 0)) {
          const t = da / (da - db);
          next.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
        }
      }
      polygon = next;
      if (!polygon.length) break;
    }
    return polygon;
  }
  let low = 0, high = Math.max(...contacts.map(point => point[2]));
  for (let step = 0; step < 19; step++) {
    const mid = (low + high) / 2;
    if (slopesAt(mid).length) high = mid;
    else low = mid;
  }
  const polygon = slopesAt(high + .0001);
  // Prefer the least tilt when more than one plane balances on the supports.
  let slope = [0, 0];
  if (!contacts.every(([x, y, z]) => high + .0001 >= z)) {
    slope = polygon.reduce((best, a, i) => {
      const b = polygon[(i + 1) % polygon.length];
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const t = Math.max(0, Math.min(1, -(a[0] * dx + a[1] * dy) / (dx * dx + dy * dy || 1)));
      const candidate = [a[0] + t * dx, a[1] + t * dy];
      return Math.hypot(...candidate) < Math.hypot(...best) ? candidate : best;
    }, polygon[0]);
  }
  const height = Math.max(...contacts.map(([x, y, z]) => z - slope[0] * x - slope[1] * y));
  return { x: slope[0], y: slope[1], height };
}

function overlapPoints(a, b) {
  if (a.left >= b.right || b.left >= a.right || a.top >= b.bottom || b.top >= a.bottom) return [];
  const result = [...a.points.filter(point => pointInside(point, b.points)), ...b.points.filter(point => pointInside(point, a.points))];
  a.points.forEach((p, i) => {
    const q = a.points[(i + 1) % a.points.length];
    const direction = subtract(q, p);
    b.points.forEach((r, j) => {
      const s = b.points[(j + 1) % b.points.length];
      const other = subtract(s, r), denominator = cross(direction, other);
      if (Math.abs(denominator) < 1e-9) return;
      const t = cross(subtract(r, p), other) / denominator;
      const u = cross(subtract(r, p), direction) / denominator;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) result.push([p[0] + t * direction[0], p[1] + t * direction[1]]);
    });
  });
  return result;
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
