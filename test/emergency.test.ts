import assert from "node:assert/strict";
import { test } from "node:test";
import { startWork } from "../server/jobs.ts";
import { addStep, advance, type Match, type Player } from "../server/match.ts";
import { report, ring } from "../server/meeting.ts";
import { sabotage } from "../server/sabotage.ts";
import { strike } from "../server/strike.ts";
import { Post, snapshotFor, statusFor } from "../server/view.ts";
import { DRAIN, type EmergencyKind, FALSE_LIGHTS, SABOTAGE_REST, SHIP_TICKS } from "../shared/emergency.ts";
import { KEEPER_LIGHT, LOW_LIGHT } from "../shared/light.ts";
import { BELL } from "../shared/map.ts";
import { TICKS_PER_SECOND } from "../shared/ticks.ts";
import { isFree } from "../shared/world.ts";
import { play, wait } from "./running.ts";

const GRASS = { x: 1300, y: 1570 };

/** A match in which Wrecker 1 has just set something off. */
function trouble(kind: EmergencyKind, by = 1) {
  const game = play({ wreckers: [1, 2], count: 8 });
  wait(game.match, SABOTAGE_REST);
  assert.ok(sabotage(game.match, game.players[by]!, kind, () => 0));
  return game;
}

/** Put a bird at a spot and let it work until it is done. */
function fix(match: Match, player: Player, spot: { x: number; y: number; seconds: number }): boolean {
  Object.assign(player, { x: spot.x, y: spot.y });
  const started = startWork(match, player);
  wait(match, spot.seconds * TICKS_PER_SECOND);
  return started;
}

test("only a living Wrecker who has waited can set off an emergency, one at a time", () => {
  const { match, players } = play({ wreckers: [1, 2], count: 8 });
  const [keeper, wrecker, fellow] = players as [Player, Player, Player];
  assert.equal(sabotage(match, wrecker, "oil"), false, "too early");
  wait(match, SABOTAGE_REST);
  assert.equal(sabotage(match, keeper, "oil"), false, "a Keeper");
  fellow.alive = false;
  assert.equal(sabotage(match, fellow, "oil"), false, "an Echo");
  fellow.alive = true;
  assert.equal(sabotage(match, wrecker, "oil"), true);
  assert.equal(sabotage(match, fellow, "ship"), false, "there is one already");
  assert.ok(fix(match, keeper, DRAIN));
  assert.equal(match.emergency, null);
  assert.equal(sabotage(match, fellow, "ship"), false, "all Wreckers share the wait");
  wait(match, SABOTAGE_REST);
  assert.equal(sabotage(match, fellow, "ship"), true);
});

test("with water in the oil, a Keeper is sent less, and a Wrecker is not", () => {
  const { match, players } = trouble("oil");
  const [keeper, wrecker] = players as [Player, Player];
  Object.assign(keeper, GRASS);
  Object.assign(wrecker, { x: GRASS.x + (LOW_LIGHT + KEEPER_LIGHT) / 2, y: GRASS.y });
  const sees = (viewer: Player, other: Player) => snapshotFor(viewer, match).players.some(({ id }) => id === other.id);
  assert.ok(!sees(keeper, wrecker));
  assert.ok(sees(wrecker, keeper));
  fix(match, players[3]!, DRAIN);
  assert.ok(sees(keeper, wrecker));
});

test("two false lights have to go out before the ship lands", () => {
  const { match, players } = trouble("ship");
  const [west, east] = [FALSE_LIGHTS[0][0]!, FALSE_LIGHTS[1][0]!];
  fix(match, players[3]!, west);
  assert.deepEqual(match.emergency?.spots.map(({ fixed }) => fixed), [true, false]);
  assert.equal(startWork(match, players[3]!) && "spot" in players[3]!.work!.on, false, "that one is out");
  fix(match, players[4]!, east);
  assert.equal(match.emergency, null);
  wait(match, SHIP_TICKS);
  assert.equal(match.phase, "roaming");
});

test("the Wreckers win when the ship lands, and not a tick before", () => {
  const { match } = trouble("ship");
  wait(match, SHIP_TICKS - 1);
  assert.equal(match.phase, "roaming");
  advance(match);
  assert.deepEqual(match.outcome, { winner: "wrecker", reason: "ship" });
});

test("walking off stops the work, and a second bird at the same spot is let go", () => {
  const { match, players } = trouble("ship");
  const [, , , a, b] = players as [Player, Player, Player, Player, Player];
  const spot = FALSE_LIGHTS[0][0]!;
  for (const player of [a, b]) Object.assign(player, { x: spot.x, y: spot.y });
  startWork(match, a);
  addStep(a, { number: 1, keys: { up: false, down: false, left: false, right: true } });
  wait(match, spot.seconds * TICKS_PER_SECOND);
  assert.equal(match.emergency!.spots[0]!.fixed, false);
  startWork(match, a);
  wait(match, 10);
  startWork(match, b);
  wait(match, spot.seconds * TICKS_PER_SECOND - 10);
  assert.equal(match.emergency!.spots[0]!.fixed, true);
  wait(match, 1);
  assert.equal(b.work, null);
});

test("an Echo cannot help, because the living would notice", () => {
  const { match, players } = trouble("ship");
  const echo = players[0]!;
  echo.alive = false;
  echo.jobs = [];
  assert.equal(fix(match, echo, FALSE_LIGHTS[0][0]!), false);
  assert.equal(match.emergency!.spots[0]!.fixed, false);
});

test("the bell is silent during an emergency, but a lantern still calls a meeting and ends it", () => {
  const { match, players } = trouble("ship");
  const [keeper, wrecker] = players as [Player, Player];
  Object.assign(keeper, { x: BELL.x, y: BELL.y + 60 });
  assert.equal(ring(match, keeper), false);
  assert.equal(keeper.hasRung, false, "it can still ring later");

  wait(match, 30 * TICKS_PER_SECOND);
  Object.assign(keeper, GRASS);
  Object.assign(wrecker, GRASS);
  assert.ok(strike(match, wrecker));
  assert.ok(report(match, wrecker));
  assert.equal(match.emergency, null);
  assert.equal(match.phase, "meeting");
});

test("everyone hears of an emergency, and no Keeper can tell which Wrecker began it", () => {
  const messages = (by: number) => {
    const { match, players } = trouble("ship", by);
    return new Post().next(players[0]!, match);
  };
  assert.deepEqual(messages(1), messages(2));
  const { match, players } = trouble("oil");
  assert.equal(statusFor(players[0]!, match).emergency?.kind, "oil");
  assert.equal(statusFor(players[0]!, match).sabotageReadyAt, null);
  assert.equal(statusFor(players[1]!, match).sabotageReadyAt, match.sabotageReadyAt);
});

test("a bird can stand at every spot, at low tide and at high tide", () => {
  for (const spot of [DRAIN, ...FALSE_LIGHTS.flat()]) {
    for (const tide of ["low", "high"] as const) assert.ok(isFree(spot, tide), spot.place);
  }
});
