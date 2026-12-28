import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_PLAYERS } from "../shared/protocol.ts";
import {
  COTTAGE,
  ISLAND,
  isFree,
  LIGHTHOUSE,
  move,
  startingPlace,
  WALK_SPEED,
} from "../shared/world.ts";

const still = { up: false, down: false, left: false, right: false };

test("walking diagonally is as fast as walking straight", () => {
  const from = { x: 600, y: 600 };
  const to = move(from, { ...still, right: true, down: true }, 0.1);
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  assert.ok(Math.abs(distance - WALK_SPEED * 0.1) < 0.001);
});

test("opposite keys cancel out", () => {
  const from = { x: 600, y: 600 };
  assert.deepEqual(move(from, { ...still, left: true, right: true }, 0.1), from);
});

test("a bird cannot walk into the sea", () => {
  let bird = { x: 600, y: 600 };
  for (let i = 0; i < 200; i++) bird = move(bird, { ...still, left: true, down: true }, 0.05);
  const fromCentre = Math.hypot(
    (bird.x - ISLAND.x) / ISLAND.radiusX,
    (bird.y - ISLAND.y) / ISLAND.radiusY,
  );
  assert.ok(fromCentre <= 1.0001);
});

test("a bird cannot walk through the lighthouse", () => {
  let bird = { x: LIGHTHOUSE.x - 200, y: LIGHTHOUSE.y };
  for (let i = 0; i < 100; i++) bird = move(bird, { ...still, right: true }, 0.05);
  assert.ok(bird.x < LIGHTHOUSE.x - LIGHTHOUSE.radiusX);
});

test("a bird slides along a wall instead of sticking to it", () => {
  const from = { x: COTTAGE.x, y: COTTAGE.y + COTTAGE.height / 2 + 8 };
  const to = move(from, { ...still, up: true, right: true }, 0.05);
  assert.ok(to.x > from.x + 5);
  assert.ok(Math.abs(to.y - from.y) < 0.001);
});

test("every bird starts somewhere free", () => {
  for (let bird = 0; bird < MAX_PLAYERS; bird++) {
    assert.ok(isFree(startingPlace(bird, MAX_PLAYERS)), `bird ${bird}`);
  }
});

// Nobody thinks of every corner, so let a bird wander into all of them.
test("a bird that wanders for hours never ends up inside anything", () => {
  let seed = 1;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  let bird = startingPlace(0, MAX_PLAYERS);
  let keys = still;
  const visited = new Set<string>();
  for (let i = 0; i < 200_000; i++) {
    if (i % 12 === 0) {
      keys = { up: random() < 0.4, down: random() < 0.4, left: random() < 0.4, right: random() < 0.4 };
    }
    bird = move(bird, keys, 0.05);
    assert.ok(isFree(bird), `step ${i}: ${bird.x}, ${bird.y}`);
    visited.add(`${Math.floor(bird.x / 100)},${Math.floor(bird.y / 100)}`);
  }
  assert.ok(visited.size > 50, "the bird should have seen most of the island");
});
