import { puzzleStack } from './puzzle-layout.js';

// Board units, seconds, and radians. The pointer controls one body only;
// everything above it responds to bounded contact friction and its own inertia.
const GRAVITY = 900;
export const PICKUP_HEIGHT = 6;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

export function createPuzzleBodies(pieces, offsets = {}) {
  return pieces.map(({ index, box }) => ({ x: offsets[index]?.x || 0, y: offsets[index]?.y || 0,
    angle: offsets[index]?.angle || 0, vx: 0, vy: 0, omega: 0,
    mass: box.width * box.height / 14400, inertia: box.width * box.height / 14400 * (box.width ** 2 + box.height ** 2) / 12,
    radius: Math.min(box.width, box.height) / 2 }));
}

export const bodyOffsets = bodies => Object.fromEntries(bodies.map((body, index) => [index,
  { x: body.x, y: body.y, angle: body.angle }]));

function contactWeights(contacts, center) {
  if (contacts.length === 1) return [1];
  if (contacts.length === 2) {
    const [a, b] = contacts.map(contact => contact.point);
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const t = clamp(((center[0] - a[0]) * dx + (center[1] - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return [1 - t, t];
  }
  const weights = contacts.map(({ point }) => 1 / Math.max(8, Math.hypot(point[0] - center[0], point[1] - center[1])));
  const sum = weights.reduce((a, b) => a + b, 0);
  return weights.map(weight => weight / sum);
}

function impulse(body, x, y, rx, ry, direction = 1) {
  body.vx += x * direction / body.mass;
  body.vy += y * direction / body.mass;
  body.omega += (rx * y - ry * x) * direction / body.inertia;
}

export function stepPuzzleMotion({ bodies, pieces, layout, order, flipped, grab = null, dt }) {
  dt = clamp(dt, 1 / 240, 1 / 30);
  const steps = Math.ceil(dt / (1 / 120)), h = dt / steps;
  const picked = grab ? bodies[grab.index] : null;
  const start = picked ? { x: picked.x, y: picked.y } : null;
  if (picked) {
    picked.vx = clamp((grab.x - picked.x) / dt, -1800, 1800);
    picked.vy = clamp((grab.y - picked.y) / dt, -1800, 1800);
    picked.omega = 0;
  }
  let stack;
  for (let step = 0; step < steps; step++) {
    stack = puzzleStack(pieces, layout, bodyOffsets(bodies), flipped, order, grab?.index ?? null,
      { shadows: false, lift: grab ? PICKUP_HEIGHT : 0 });
    const weights = {}, loads = bodies.map(body => body.mass);
    for (const index of [...order].reverse()) {
      weights[index] = contactWeights(stack[index].contacts, stack[index].center);
      stack[index].contacts.forEach((contact, i) => {
        if (contact.index !== null) loads[contact.index] += loads[index] * weights[index][i];
      });
    }
    for (const index of order) {
      if (index === grab?.index) continue;
      const body = bodies[index], plane = stack[index].plane;
      body.vx -= plane.x * GRAVITY * h;
      body.vy -= plane.y * GRAVITY * h;
    }
    // Two impulse passes let multiple supports share the load without treating
    // any overlapping pieces as a welded group or a spring tether.
    for (let pass = 0; pass < 2; pass++) for (const index of order) {
      if (index === grab?.index) continue;
      const body = bodies[index], surface = stack[index];
      surface.contacts.forEach((contact, i) => {
        const base = contact.index === null ? null : bodies[contact.index];
        const baseSurface = contact.index === null ? null : stack[contact.index];
        const rx = contact.point[0] - surface.center[0], ry = contact.point[1] - surface.center[1];
        const bx = baseSurface ? contact.point[0] - baseSurface.center[0] : 0;
        const by = baseSurface ? contact.point[1] - baseSurface.center[1] : 0;
        const relativeX = (base ? base.vx - base.omega * by : 0) - (body.vx - body.omega * ry);
        const relativeY = (base ? base.vy + base.omega * bx : 0) - (body.vy + body.omega * rx);
        const speed = Math.hypot(relativeX, relativeY);
        const normal = loads[index] * weights[index][i] * GRAVITY;
        const dynamicBase = base && contact.index !== grab?.index;
        if (speed > 1e-6) {
          const nx = relativeX / speed, ny = relativeY / speed;
          const arm = rx * ny - ry * nx, baseArm = bx * ny - by * nx;
          const inverseMass = 1 / body.mass + arm * arm / body.inertia +
            (dynamicBase ? 1 / base.mass + baseArm * baseArm / base.inertia : 0);
          const desired = speed / inverseMass;
          const staticLimit = normal * (base ? .28 : .4) * h / 2;
          const magnitude = desired <= staticLimit ? desired : normal * (base ? .18 : .3) * h / 2;
          impulse(body, nx * magnitude, ny * magnitude, rx, ry);
          if (dynamicBase) impulse(base, nx * magnitude, ny * magnitude, bx, by, -1);
        }
        const spin = (base?.omega || 0) - body.omega;
        const inverseInertia = 1 / body.inertia + (dynamicBase ? 1 / base.inertia : 0);
        const spinLimit = normal * body.radius * (base ? .012 : .05) * h;
        const torque = clamp(spin / inverseInertia, -spinLimit, spinLimit);
        body.omega += torque / body.inertia;
        if (dynamicBase) base.omega -= torque / base.inertia;
      });
    }
    bodies.forEach((body, index) => {
      if (index === grab?.index) {
        body.x = start.x + (grab.x - start.x) * (step + 1) / steps;
        body.y = start.y + (grab.y - start.y) * (step + 1) / steps;
        return;
      }
      body.vx *= Math.exp(-.8 * h); body.vy *= Math.exp(-.8 * h);
      body.omega = clamp(body.omega * Math.exp(-1.5 * h), -2, 2);
      if (Math.hypot(body.vx, body.vy) < .35) body.vx = body.vy = 0;
      if (Math.abs(body.omega) < .004) body.omega = 0;
      body.x += body.vx * h; body.y += body.vy * h;
      body.angle += body.omega * h * 180 / Math.PI;
      const minX = 4 - layout.pieces[index].x, minY = 4 - layout.pieces[index].y;
      if (body.x < minX) { body.x = minX; body.vx = Math.max(0, body.vx); }
      if (body.y < minY) { body.y = minY; body.vy = Math.max(0, body.vy); }
    });
  }
  return { offsets: bodyOffsets(bodies), stack,
    moving: Boolean(grab) || bodies.some(body => Math.hypot(body.vx, body.vy) > .35 || Math.abs(body.omega) > .004) };
}
