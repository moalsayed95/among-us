// The promise of chapter 3: at 150 ms of delay, movement still looks smooth.
import assert from "node:assert/strict";
import { test } from "node:test";
import { OwnBird } from "../client/predict.ts";
import type { Keys } from "../shared/protocol.ts";
import { WALK_SPEED } from "../shared/world.ts";
import { type Frame, simulate } from "./simulate.ts";

const still: Keys = { up: false, down: false, left: false, right: false };
const right: Keys = { ...still, right: true };
const PRESS = 1000;
const RELEASE = 3000;
const perFrame = WALK_SPEED / 60;

const walk = {
  lag: 150,
  jitter: 20,
  start: { x: 1300, y: 1570 }, // two seconds of free grass to the right
  ms: 4500,
  keysAt: (ms: number) => (ms >= PRESS && ms < RELEASE ? right : still),
};
type View = "own" | "ownRaw" | "other" | "otherRaw";

const firstMove = (frames: Frame[], view: View) =>
  frames.find((frame) => frame[view].x > walk.start.x + 0.1)!.ms - PRESS;

/** How far the bird moved in each frame while it was walking. */
function jumps(frames: Frame[], view: View): number[] {
  const begin = frames.findIndex((frame) => frame[view].x > walk.start.x + 0.1);
  const end = frames.findIndex((frame) => frame[view].x > frames.at(-1)![view].x - 0.1);
  return frames
    .slice(begin + 1, end)
    .map((frame, i) => Math.abs(frame[view].x - frames[begin + i]![view].x));
}
const biggest = (values: number[]) => Math.max(...values);
const standing = (values: number[]) => values.filter((value) => value < 0.1).length / values.length;

test("your own bird answers on the next frame, not after a round trip", () => {
  const frames = simulate(walk);
  assert.ok(firstMove(frames, "own") <= 34, `${firstMove(frames, "own")} ms`);
  assert.ok(firstMove(frames, "ownRaw") >= 150, "without prediction it waits");
});

test("your own bird walks evenly and is never corrected", () => {
  const frames = simulate(walk);
  assert.ok(biggest(jumps(frames, "own")) < perFrame * 1.1);
  assert.equal(standing(jumps(frames, "own")), 0);
  assert.equal(frames.at(-1)!.corrections, 0);
  assert.ok(Math.abs(frames.at(-1)!.own.x - frames.at(-1)!.ownRaw.x) < 0.1);
});

test("other birds glide instead of jumping", (t) => {
  const frames = simulate(walk);
  const raw = jumps(frames, "otherRaw");
  const smooth = jumps(frames, "other");
  t.diagnostic(`biggest jump: ${biggest(raw).toFixed(1)} before, ${biggest(smooth).toFixed(1)} after`);
  t.diagnostic(`frames standing still: ${standing(raw).toFixed(2)} before, ${standing(smooth).toFixed(2)} after`);
  assert.ok(biggest(raw) > perFrame * 2.5, "without interpolation it jumps");
  assert.ok(biggest(smooth) < perFrame * 1.5);
  assert.ok(standing(smooth) < 0.05);
});

test("prediction agrees with the server around walls and corners", () => {
  // Turn every 300 ms for a minute, bumping into whatever is in the way.
  const turns = [
    right,
    { ...right, up: true },
    { ...still, up: true },
    { ...still, left: true },
    { ...still, left: true, down: true },
    { ...still, down: true },
    { ...right, down: true },
  ];
  const frames = simulate({
    ...walk,
    jitter: 40,
    ms: 60_000,
    keysAt: (ms) => turns[Math.floor(ms / 300) ** 2 % turns.length]!,
  });
  assert.ok(biggest(frames.map((frame) => frame.own.x)) > 600, "it should get around");
  assert.equal(frames.at(-1)!.corrections, 0);
});

test("when the server moves you, the picture follows without a jump", () => {
  const frames = simulate({ ...walk, shoveAt: { ms: 2000, x: -60 } });
  assert.equal(frames.at(-1)!.corrections, 1);
  assert.ok(Math.abs(frames.at(-1)!.own.x - frames.at(-1)!.ownRaw.x) < 0.1);
  assert.ok(biggest(jumps(frames, "own")) < 12, "60 units are spread over several frames");
});

test("a cheat who edits the position in the browser is pulled back", () => {
  const start = { x: 1300, y: 1570 };
  const bird = new OwnBird(start, 0);
  bird.cheat(150);
  assert.equal(bird.position().x, 1450);
  bird.correct(start, 0, "low");
  for (let i = 0; i < 60; i++) bird.advance(1 / 60, still, "low");
  assert.ok(Math.abs(bird.position().x - start.x) < 0.1);
});
