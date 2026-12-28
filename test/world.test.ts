import assert from "node:assert/strict";
import { test } from "node:test";
import { ISLAND, LIGHTHOUSE, move, WALK_SPEED } from "../shared/world.ts";

const still = { up: false, down: false, left: false, right: false };

test("walking diagonally is as fast as walking straight", () => {
  const from = { x: 500, y: 600 };
  const to = move(from, { ...still, right: true, down: true }, 0.1);
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  assert.ok(Math.abs(distance - WALK_SPEED * 0.1) < 0.001);
});

test("opposite keys cancel out", () => {
  const from = { x: 500, y: 600 };
  assert.deepEqual(move(from, { ...still, left: true, right: true }, 0.1), from);
});

test("a bird cannot walk into the sea", () => {
  let bird = { x: 500, y: 600 };
  for (let i = 0; i < 200; i++) bird = move(bird, { ...still, left: true, down: true }, 0.05);
  const fromCentre = Math.hypot(
    (bird.x - ISLAND.x) / ISLAND.radiusX,
    (bird.y - ISLAND.y) / ISLAND.radiusY,
  );
  assert.ok(fromCentre <= 1.0001);
});

test("a bird cannot walk through the lighthouse", () => {
  let bird = { x: LIGHTHOUSE.x - 200, y: LIGHTHOUSE.y };
  for (let i = 0; i < 100; i++) {
    bird = move(bird, { ...still, right: true }, 0.05);
    const distance = Math.hypot(bird.x - LIGHTHOUSE.x, bird.y - LIGHTHOUSE.y);
    assert.ok(distance >= LIGHTHOUSE.radius - 0.001);
  }
});
