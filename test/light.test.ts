// The promise of chapter 6: what your lantern does not reach, you are never sent.
import assert from "node:assert/strict";
import { test } from "node:test";
import { startWork } from "../server/jobs.ts";
import type { Player } from "../server/match.ts";
import { strike } from "../server/strike.ts";
import { Post, snapshotFor, statusFor } from "../server/view.ts";
import { nextStep } from "../shared/jobs.ts";
import { isLit, KEEPER_LIGHT, lightReach, litOutline, WRECKER_LIGHT } from "../shared/light.ts";
import { type Point, WORLD } from "../shared/map.ts";
import { LANTERN_REACH } from "../shared/meeting.ts";
import { STRIKE_REACH } from "../shared/strike.ts";
import { isFree, wallBetween } from "../shared/world.ts";
import { play, rest, wait } from "./running.ts";

const GRASS = { x: 1300, y: 1570 };
const FAR = { x: 2600, y: 1130 };

test("a bird is sent only while it is inside your light", () => {
  const { match, players } = play({ wreckers: [3] });
  const [viewer, other] = players as [Player, Player];
  const sees = () => snapshotFor(viewer, match).players.some(({ id }) => id === other.id);
  Object.assign(viewer, GRASS);
  Object.assign(other, { x: GRASS.x + KEEPER_LIGHT - 1, y: GRASS.y });
  assert.ok(sees());
  Object.assign(other, { x: GRASS.x + KEEPER_LIGHT + 1, y: GRASS.y });
  assert.ok(!sees());
  viewer.role = "wrecker";
  assert.ok(sees(), "a Wrecker sees further");
  assert.ok(WRECKER_LIGHT > KEEPER_LIGHT);
});

test("light stops at a wall and goes through a door", () => {
  // The cottage has a door in its south wall, at x 760.
  const inside = { x: 760, y: 740 };
  assert.ok(isLit(inside, { x: 760, y: 900 }, KEEPER_LIGHT), "out through the door");
  assert.ok(!isLit({ x: 960, y: 740 }, { x: 960, y: 900 }, KEEPER_LIGHT), "the wall next to it");
  // The lighthouse is round, with doors to the east, south and west.
  assert.ok(isLit({ x: 1600, y: 1050 }, { x: 1600, y: 1250 }, KEEPER_LIGHT));
  assert.ok(!isLit({ x: 1600, y: 760 }, { x: 1600, y: 580 }, KEEPER_LIGHT));
});

test("whatever you can reach, you can also see", () => {
  let seed = 5;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const reach = Math.max(STRIKE_REACH, LANTERN_REACH);
  let checked = 0;
  while (checked < 20_000) {
    const from = { x: random() * WORLD.width, y: random() * WORLD.height };
    const angle = random() * Math.PI * 2;
    const away = random() * reach;
    const to = { x: from.x + Math.cos(angle) * away, y: from.y + Math.sin(angle) * away };
    if (!isFree(from, "low") || !isFree(to, "low") || wallBetween(from, to)) continue;
    checked += 1;
    assert.ok(isLit(from, to, lightReach("keeper")), JSON.stringify([from, to]));
  }
});

test("the light on your screen ends where the server's light ends", () => {
  for (const from of [GRASS, { x: 900, y: 600 }, { x: 1600, y: 1040 }]) {
    for (const edge of litOutline(from, KEEPER_LIGHT)) {
      const at = (part: number): Point => ({
        x: from.x + (edge.x - from.x) * part,
        y: from.y + (edge.y - from.y) * part,
      });
      assert.ok(isLit(from, at(0.999), KEEPER_LIGHT));
      assert.ok(!isLit(from, at(1.001), KEEPER_LIGHT));
    }
  }
});

test("a strike in the dark does not change one byte for a bystander", () => {
  const messages = (strikes: boolean) => {
    const { match, players } = play({ wreckers: [1, 2], count: 8 });
    const [victim, wrecker, , bystander] = players as [Player, Player, Player, Player];
    rest(match);
    Object.assign(victim, FAR);
    Object.assign(wrecker, FAR);
    Object.assign(bystander, GRASS);
    const post = new Post();
    const received = post.next(bystander, match);
    if (strikes) assert.ok(strike(match, wrecker));
    wait(match, 40);
    return [...received, ...post.next(bystander, match)];
  };
  assert.deepEqual(messages(true), messages(false));
});

test("what a bird does in the dark is never sent, and a lantern is found by walking up to it", () => {
  const { match, players } = play({ wreckers: [1], count: 5 });
  const [victim, wrecker, viewer] = players as [Player, Player, Player];
  rest(match);
  for (const player of players) Object.assign(player, GRASS);
  Object.assign(victim, FAR);
  Object.assign(wrecker, FAR);
  const post = new Post();
  post.next(viewer, match);
  const [before] = post.next(viewer, match);
  Object.assign(wrecker, nextStep(wrecker.jobs[0]!)!);
  assert.ok(startWork(match, wrecker));
  assert.deepEqual(post.next(viewer, match), [before]);

  Object.assign(wrecker, FAR);
  strike(match, wrecker);
  assert.deepEqual(statusFor(viewer, match).lanterns, []);
  Object.assign(viewer, { x: FAR.x + 60, y: FAR.y });
  assert.equal(statusFor(viewer, match).lanterns.length, 1);
});

test("in the lobby, at a meeting and as an Echo you see everyone who may be seen", () => {
  const { match, players } = play({ wreckers: [1], count: 5 });
  const [echo, , viewer] = players as [Player, Player, Player];
  Object.assign(echo, FAR);
  players.slice(2).forEach((player) => Object.assign(player, GRASS));
  assert.ok(snapshotFor(viewer, match).players.length < 5);
  echo.alive = false;
  assert.equal(snapshotFor(echo, match).players.length, 5);
  match.phase = "voting";
  assert.equal(snapshotFor(viewer, match).players.length, 4, "all but the Echo");
});
