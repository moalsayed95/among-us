import assert from "node:assert/strict";
import { test } from "node:test";
import {
  BELL,
  BOATHOUSE,
  COTTAGE,
  ISLAND,
  LIGHTHOUSE,
  placeName,
  ROOMS,
  WORLD,
} from "../shared/map.ts";
import { type Keys, MAX_PLAYERS } from "../shared/protocol.ts";
import { BIRD, isFree, move, startingPlace, WALK_SPEED } from "../shared/world.ts";

const still = { up: false, down: false, left: false, right: false };

test("walking diagonally is as fast as walking straight", () => {
  const from = { x: 1300, y: 1570 };
  const to = move(from, { ...still, right: true, down: true }, 0.1);
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  assert.ok(Math.abs(distance - WALK_SPEED * 0.1) < 0.001);
});

test("opposite keys cancel out", () => {
  const from = { x: 1300, y: 1570 };
  assert.deepEqual(move(from, { ...still, left: true, right: true }, 0.1), from);
});

test("a bird cannot walk into the sea", () => {
  let bird = { x: 1300, y: 1570 };
  for (let i = 0; i < 200; i++) bird = move(bird, { ...still, left: true, down: true }, 0.05);
  const fromCentre = Math.hypot(
    (bird.x - ISLAND.x) / ISLAND.radiusX,
    (bird.y - ISLAND.y) / ISLAND.radiusY,
  );
  assert.ok(fromCentre <= 1.0001);
});

test("the lighthouse keeps birds out, except at its doors", () => {
  const placesOnTheWayUp = (x: number) => {
    let bird = { x, y: 1200 };
    const places = new Set<string>();
    for (let i = 0; i < 40; i++) {
      bird = move(bird, { ...still, up: true }, 0.05);
      places.add(placeName(bird));
    }
    return places;
  };
  assert.ok(placesOnTheWayUp(LIGHTHOUSE.x).has("Lamp room"), "the south door is open");
  assert.ok(!placesOnTheWayUp(LIGHTHOUSE.x - 200).has("Lamp room"), "the wall is solid");
});

test("a bird slides along a wall instead of sticking to it", () => {
  const from = { x: COTTAGE.x, y: COTTAGE.y + COTTAGE.height / 2 - BIRD.radiusY };
  const to = move(from, { ...still, down: true, right: true }, 0.05);
  assert.ok(to.x > from.x + 5);
  assert.ok(Math.abs(to.y - from.y) < 0.001);
});

// Flood the island from the bell. A blocked door or a prop in the way shows up here.
test("a bird can walk from the bell to every room", () => {
  const names = new Set<string>();
  const seen = new Set<string>();
  const queue = [startingPlace(0, MAX_PLAYERS)];
  while (queue.length > 0) {
    const { x, y } = queue.pop()!;
    const key = `${Math.round(x / 10)},${Math.round(y / 10)}`;
    if (seen.has(key) || !isFree({ x, y })) continue;
    seen.add(key);
    names.add(placeName({ x, y }));
    queue.push({ x: x + 10, y }, { x: x - 10, y }, { x, y: y + 10 }, { x, y: y - 10 });
  }
  const places = [...ROOMS.map((room) => room.name), "Lamp room", "Tide pools", "Signal mast"];
  for (const place of places) assert.ok(names.has(place), place);
  assert.equal(placeName(BELL), "Storm bell");
});

test("every bird starts somewhere free", () => {
  for (let bird = 0; bird < MAX_PLAYERS; bird++) {
    assert.ok(isFree(startingPlace(bird, MAX_PLAYERS)), `bird ${bird}`);
  }
});

test("there is no spot where a bird gets stuck", () => {
  const directions: Keys[] = [
    { ...still, up: true },
    { ...still, down: true },
    { ...still, left: true },
    { ...still, right: true },
  ];
  for (let x = 0; x < WORLD.width; x += 7) {
    for (let y = 0; y < WORLD.height; y += 7) {
      if (!isFree({ x, y })) continue;
      const canLeave = directions.some((keys) => {
        const to = move({ x, y }, keys, 0.05);
        return Math.hypot(to.x - x, to.y - y) > 6;
      });
      assert.ok(canLeave, `stuck at ${x}, ${y}`);
    }
  }
});

test("a bird that is a little off can still walk through a door", () => {
  for (const room of ROOMS) {
    for (const { side, offset, width } of room.doors) {
      if (room === BOATHOUSE && side === "south") continue; // leads to the water
      const wayIn = { north: "down", south: "up", west: "right", east: "left" } as const;
      const flat = side === "north" || side === "south";
      const sign = side === "north" || side === "west" ? -1 : 1;
      for (const off of [-0.3, 0, 0.3]) {
        const along = offset + off * width;
        const away = sign * ((flat ? room.height : room.width) / 2 + 60);
        let bird = flat
          ? { x: room.x + along, y: room.y + away }
          : { x: room.x + away, y: room.y + along };
        for (let i = 0; i < 7; i++) bird = move(bird, { ...still, [wayIn[side]]: true }, 0.05);
        assert.equal(placeName(bird), room.name, `${side} door, ${off} off centre`);
      }
    }
  }
});

// Nobody thinks of every corner, so let a bird wander into all of them.
test("a bird that wanders for hours never ends up inside or behind anything", () => {
  let seed = 1;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  let bird = startingPlace(0, MAX_PLAYERS);
  let keys = still;
  const visited = new Set<string>();
  for (let i = 0; i < 200_000; i++) {
    if (i % 12 === 0) {
      keys = { up: random() < 0.4, down: random() < 0.4, left: random() < 0.4, right: random() < 0.4 };
    }
    const before = bird;
    bird = move(bird, keys, 0.05);
    assert.ok(isFree(bird), `step ${i}: ${bird.x}, ${bird.y}`);
    // One step is 13 units and the thinnest wall is more than twice that, so a
    // longer jump means the bird was pushed out on the wrong side.
    const jumped = Math.hypot(bird.x - before.x, bird.y - before.y);
    assert.ok(jumped < 26, `step ${i}: jumped ${jumped} from ${before.x}, ${before.y}`);
    visited.add(`${Math.floor(bird.x / 100)},${Math.floor(bird.y / 100)}`);
  }
  assert.ok(visited.size > 150, `the bird only saw ${visited.size} squares`);
});
