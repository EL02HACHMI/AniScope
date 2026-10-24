import { describe, expect, it } from "vitest";
import {
  createBody,
  placeBody,
  resizeBody,
  resolveCollisions,
  stepBodies,
  type Bounds,
  type PhysicsProfile,
} from "../src/floating-tools-physics";

const profile: PhysicsProfile = {
  id: "story",
  mass: 1,
  stiffness: 3,
  damping: 2,
  gravity: 18,
  drift: 20,
  driftSpeed: 0.6,
  spin: 1,
  restAngle: 0,
  pointerStrength: 40,
};

const bounds: Bounds = { minX: 0, minY: 0, maxX: 200, maxY: 200 };
const stillPointer = { x: 0, y: 0, active: false };

function bodyAt(x: number, y: number) {
  const body = createBody(profile, 0);
  resizeBody(body, 60, 60);
  placeBody(body, x, y, bounds);
  return body;
}

describe("floating tool physics", () => {
  it("keeps a thrown object inside the viewport", () => {
    const body = bodyAt(100, 100);
    body.vx = 5000;
    body.vy = 5000;
    stepBodies([body], 1 / 60, 0, bounds, stillPointer);
    expect(body.x).toBeGreaterThanOrEqual(bounds.minX);
    expect(body.x).toBeLessThanOrEqual(bounds.maxX);
    expect(body.y).toBeGreaterThanOrEqual(bounds.minY);
    expect(body.y).toBeLessThanOrEqual(bounds.maxY);
  });

  it("separates overlapping objects and exchanges momentum", () => {
    const first = bodyAt(50, 80);
    const second = bodyAt(90, 80);
    first.vx = 100;
    second.vx = -20;
    resolveCollisions([first, second], bounds);
    const distance = Math.hypot(
      second.x + second.width / 2 - (first.x + first.width / 2),
      second.y + second.height / 2 - (first.y + first.height / 2),
    );
    expect(distance).toBeGreaterThanOrEqual(first.width / 2 + second.width / 2 - 0.01);
    expect(first.vx).toBeLessThan(100);
  });

  it("damps motion instead of letting velocity accumulate forever", () => {
    const body = bodyAt(100, 100);
    body.stiffness = 0;
    body.gravity = 0;
    body.vx = 120;
    for (let frame = 0; frame < 120; frame += 1)
      stepBodies([body], 1 / 60, frame / 60, bounds, stillPointer);
    expect(Math.abs(body.vx)).toBeLessThan(5);
  });

  it("clamps an existing body after the viewport shrinks", () => {
    const body = bodyAt(180, 180);
    placeBody(body, 180, 180, { minX: 0, minY: 0, maxX: 120, maxY: 120 });
    expect(body.x).toBe(120);
    expect(body.y).toBe(120);
    expect(body.anchorX).toBe(120);
    expect(body.anchorY).toBe(120);
  });
});
