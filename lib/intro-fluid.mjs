export const INTRO_DURATION = 2400;
export const COVER_HANDOFF = 1500;

const TAU = Math.PI * 2;
const smooth = value => {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
};

// Independent traveling ripples deform the surface instead of translating a cutout.
export function fluidEdge(elapsed, aspect, trailing = false, layer = 0) {
  const progress = smooth((elapsed - (trailing ? COVER_HANDOFF : 550)) / 900);
  const baseline = 1180 - 1440 * progress + layer * (trailing ? 18 : -18);
  const amplitude = 96 * Math.min(1, Math.max(0.4, aspect * 0.8)) *
    (0.7 + Math.sin(progress * Math.PI) * 0.3);
  const phase = elapsed * (trailing ? 0.0034 : 0.0048) + (trailing ? 1.8 : 0) + layer * 0.24;

  return Array.from({ length: 27 }, (_, index) => {
    const x = -60 + index * 60;
    const u = x / 1440;
    const ripple = Math.sin(u * TAU * 1.25 - phase) +
      0.42 * Math.sin(u * TAU * 2.9 + phase * 1.7) +
      0.18 * Math.sin(u * TAU * 4.6 - phase * 0.8);
    return { x, y: baseline + amplitude * ripple };
  });
}

function curve(points) {
  let path = '';
  const n = value => value.toFixed(2);
  for (let index = 0; index < points.length - 1; index++) {
    const before = points[Math.max(0, index - 1)];
    const from = points[index];
    const to = points[index + 1];
    const after = points[Math.min(points.length - 1, index + 2)];
    path += ` C${n(from.x + (to.x - before.x) / 6)} ${n(from.y + (to.y - before.y) / 6)}` +
      ` ${n(to.x - (after.x - from.x) / 6)} ${n(to.y - (after.y - from.y) / 6)}` +
      ` ${n(to.x)} ${n(to.y)}`;
  }
  return path;
}

export function fluidPath(elapsed, aspect, layer = 0) {
  const front = fluidEdge(elapsed, aspect, false, layer);
  const back = fluidEdge(elapsed, aspect, true, layer).reverse();
  return `M${front[0].x} ${front[0].y.toFixed(2)}${curve(front)}` +
    ` L${back[0].x} ${back[0].y.toFixed(2)}${curve(back)} Z`;
}
