export type ToolId = "fate" | "story" | "memory";

export type PhysicsProfile = {
  id: ToolId;
  /** Relative weight used by collision impulses. */
  mass: number;
  /** Pull back towards the object's home anchor. */
  stiffness: number;
  /** Linear velocity loss, in inverse seconds. */
  damping: number;
  /** A small downward bias so the objects feel weighted rather than weightless. */
  gravity: number;
  /** Idle wandering amplitude, in pixels. */
  drift: number;
  driftSpeed: number;
  /** How much angular momentum a collision or drag can create. */
  spin: number;
  restAngle: number;
  /** Gentle repulsion from a nearby cursor, in pixels per second squared. */
  pointerStrength: number;
};

export type PhysicsBody = PhysicsProfile & {
  width: number;
  height: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  angularVelocity: number;
  anchorX: number;
  anchorY: number;
  phase: number;
  dragging: boolean;
  hovered: boolean;
  initialized: boolean;
};

/** Safe top-left positions for a body inside the viewport. */
export type Bounds = {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
};

export type Pointer = {
  x: number;
  y: number;
  active: boolean;
};

const TAU = Math.PI * 2;
const WALL_RESTITUTION = 0.48;
const COLLISION_RESTITUTION = 0.52;
const MAX_SPEED = 1500;

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export function createBody(
  profile: PhysicsProfile,
  phase: number,
): PhysicsBody {
  return {
    ...profile,
    width: 60,
    height: 60,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    angle: profile.restAngle,
    angularVelocity: 0,
    anchorX: 0,
    anchorY: 0,
    phase,
    dragging: false,
    hovered: false,
    initialized: false,
  };
}

export function resizeBody(
  body: PhysicsBody,
  width: number,
  height: number,
): void {
  body.width = width;
  body.height = height;
}

/**
 * Move a body's home anchor and keep it inside the viewport. A new body starts
 * exactly on its anchor; existing bodies are clamped so resizing never strands
 * one off-screen.
 */
export function placeBody(
  body: PhysicsBody,
  anchorX: number,
  anchorY: number,
  bounds: Bounds,
): void {
  body.anchorX = clamp(anchorX, bounds.minX, bounds.maxX);
  body.anchorY = clamp(anchorY, bounds.minY, bounds.maxY);
  if (!body.initialized) {
    body.x = body.anchorX;
    body.y = body.anchorY;
    body.initialized = true;
    return;
  }
  body.x = clamp(body.x, bounds.minX, bounds.maxX);
  body.y = clamp(body.y, bounds.minY, bounds.maxY);
}

export function stepBody(
  body: PhysicsBody,
  dt: number,
  time: number,
  bounds: Bounds,
  pointer: Pointer,
): void {
  if (!body.initialized || body.dragging) return;

  const targetX = clamp(
    body.anchorX + Math.sin(time * body.driftSpeed + body.phase) * body.drift,
    bounds.minX,
    bounds.maxX,
  );
  const targetY = clamp(
    body.anchorY +
      Math.cos(time * body.driftSpeed * 0.74 + body.phase * 1.6) *
        body.drift *
        0.62,
    bounds.minY,
    bounds.maxY,
  );

  let ax = (targetX - body.x) * body.stiffness;
  let ay = (targetY - body.y) * body.stiffness + body.gravity;

  // The cursor is a soft force field. It is deliberately weak, and disabled
  // while the object is hovered so a pointer can always land on the button.
  if (pointer.active && !body.hovered) {
    const centerX = body.x + body.width / 2;
    const centerY = body.y + body.height / 2;
    const dx = centerX - pointer.x;
    const dy = centerY - pointer.y;
    const distance = Math.hypot(dx, dy);
    const inner = body.width / 2 + 14;
    const reach = 180;
    if (distance > inner && distance < reach) {
      const falloff = 1 - (distance - inner) / (reach - inner);
      const force = body.pointerStrength * falloff;
      ax += (dx / distance) * force;
      ay += (dy / distance) * force;
      body.angularVelocity +=
        (dx >= 0 ? -1 : 1) * force * 0.0007 * body.spin * dt;
    }
  }

  body.vx += ax * dt;
  body.vy += ay * dt;

  const linearDamping = Math.exp(-body.damping * dt);
  body.vx *= linearDamping;
  body.vy *= linearDamping;

  const speed = Math.hypot(body.vx, body.vy);
  if (speed > MAX_SPEED) {
    const scale = MAX_SPEED / speed;
    body.vx *= scale;
    body.vy *= scale;
  }

  body.x += body.vx * dt;
  body.y += body.vy * dt;

  // A weak angular spring lets objects tumble after a throw, then settle into
  // their own relaxed angle instead of spinning forever.
  body.angularVelocity += (body.restAngle - body.angle) * 2.15 * dt;
  body.angularVelocity *= Math.exp(-2.35 * dt);
  body.angle += body.angularVelocity * dt;
  if (body.angle > Math.PI) body.angle -= TAU;
  if (body.angle < -Math.PI) body.angle += TAU;

  if (body.x < bounds.minX) {
    body.x = bounds.minX;
    if (body.vx < 0) {
      body.vx *= -WALL_RESTITUTION;
      body.angularVelocity += 0.28 * body.spin;
    }
  } else if (body.x > bounds.maxX) {
    body.x = bounds.maxX;
    if (body.vx > 0) {
      body.vx *= -WALL_RESTITUTION;
      body.angularVelocity -= 0.28 * body.spin;
    }
  }

  if (body.y < bounds.minY) {
    body.y = bounds.minY;
    if (body.vy < 0) {
      body.vy *= -WALL_RESTITUTION;
      body.angularVelocity -= body.vx * 0.0012;
    }
  } else if (body.y > bounds.maxY) {
    body.y = bounds.maxY;
    if (body.vy > 0) {
      body.vy *= -WALL_RESTITUTION;
      body.angularVelocity += body.vx * 0.0016;
    }
  }

  if (Math.abs(body.vx) < 0.04) body.vx = 0;
  if (Math.abs(body.vy) < 0.04) body.vy = 0;
  if (Math.abs(body.angularVelocity) < 0.002) body.angularVelocity = 0;
}

/**
 * Circle collision with positional correction and an impulse. Dragged bodies
 * act as infinite mass so they can push their neighbours without fighting the
 * pointer.
 */
export function resolveCollisions(
  bodies: PhysicsBody[],
  bounds: Bounds,
): void {
  for (let i = 0; i < bodies.length; i += 1) {
    const a = bodies[i];
    if (!a.initialized) continue;
    for (let j = i + 1; j < bodies.length; j += 1) {
      const b = bodies[j];
      if (!b.initialized) continue;

      const radiusA = a.width / 2;
      const radiusB = b.width / 2;
      const ax = a.x + radiusA;
      const ay = a.y + a.height / 2;
      const bx = b.x + radiusB;
      const by = b.y + b.height / 2;
      const dx = bx - ax;
      const dy = by - ay;
      const minimum = radiusA + radiusB;
      const distanceSquared = dx * dx + dy * dy;
      if (distanceSquared >= minimum * minimum) continue;

      const distance = Math.sqrt(distanceSquared);
      const nx = distance > 0.0001 ? dx / distance : 1;
      const ny = distance > 0.0001 ? dy / distance : 0;
      const overlap = minimum - Math.max(distance, 0.0001);
      const inverseMassA = a.dragging ? 0 : 1 / a.mass;
      const inverseMassB = b.dragging ? 0 : 1 / b.mass;
      const inverseMassSum = inverseMassA + inverseMassB;
      if (inverseMassSum === 0) continue;

      a.x -= nx * overlap * (inverseMassA / inverseMassSum);
      a.y -= ny * overlap * (inverseMassA / inverseMassSum);
      b.x += nx * overlap * (inverseMassB / inverseMassSum);
      b.y += ny * overlap * (inverseMassB / inverseMassSum);

      const relativeX = b.vx - a.vx;
      const relativeY = b.vy - a.vy;
      const velocityAlongNormal = relativeX * nx + relativeY * ny;
      if (velocityAlongNormal >= 0) continue;

      const impulse =
        (-(1 + COLLISION_RESTITUTION) * velocityAlongNormal) / inverseMassSum;
      a.vx -= impulse * nx * inverseMassA;
      a.vy -= impulse * ny * inverseMassA;
      b.vx += impulse * nx * inverseMassB;
      b.vy += impulse * ny * inverseMassB;

      const spin = impulse * 0.0011;
      a.angularVelocity -= spin * (ny >= 0 ? 1 : -1);
      b.angularVelocity += spin * (ny >= 0 ? 1 : -1);
    }
  }

  for (const body of bodies) {
    body.x = clamp(body.x, bounds.minX, bounds.maxX);
    body.y = clamp(body.y, bounds.minY, bounds.maxY);
  }
}

export function stepBodies(
  bodies: PhysicsBody[],
  dt: number,
  time: number,
  bounds: Bounds,
  pointer: Pointer,
): void {
  for (const body of bodies) stepBody(body, dt, time, bounds, pointer);
  resolveCollisions(bodies, bounds);
}
