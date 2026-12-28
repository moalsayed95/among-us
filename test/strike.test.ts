import assert from "node:assert/strict";
import { test } from "node:test";
import { startWork } from "../server/jobs.ts";
import type { Player } from "../server/match.ts";
import { strike } from "../server/strike.ts";
import { Post, snapshotFor, statusFor } from "../server/view.ts";
import { nextStep } from "../shared/jobs.ts";
import { STRIKE_REACH, STRIKE_REST } from "../shared/strike.ts";
import { play, wait } from "./running.ts";

const GRASS = { x: 1300, y: 1570 };

test("only a rested Wrecker can strike, and only a Keeper close by", () => {
  const { match, players } = play({ wreckers: [1, 2], count: 8 });
  const [keeper, wrecker, fellow] = players as [Player, Player, Player];
  Object.assign(wrecker, GRASS);
  Object.assign(fellow, { x: GRASS.x + 20, y: GRASS.y });
  assert.equal(strike(match, wrecker), false, "too early");
  wait(match, STRIKE_REST);
  assert.equal(strike(match, wrecker), false, "a fellow Wrecker does not count");
  Object.assign(keeper, { x: GRASS.x + STRIKE_REACH + 5, y: GRASS.y });
  assert.equal(strike(match, wrecker), false, "too far");
  Object.assign(keeper, { x: GRASS.x + STRIKE_REACH - 5, y: GRASS.y });
  assert.equal(strike(match, keeper), false, "a Keeper cannot strike");
  assert.equal(strike(match, wrecker), true);
  assert.equal(keeper.alive, false);
  assert.equal(match.lanterns.length, 1);

  Object.assign(players[3]!, GRASS);
  assert.equal(strike(match, wrecker), false, "has to rest again");
});

test("nobody can strike through a wall", () => {
  const { match, players } = play({ wreckers: [1] });
  wait(match, STRIKE_REST);
  // The north wall of the cottage is between them.
  Object.assign(players[1]!, { x: 900, y: 500 });
  Object.assign(players[0]!, { x: 900, y: 450 });
  assert.equal(strike(match, players[1]!), false);
});

test("the living receive nothing about an Echo, and Echoes see everyone", () => {
  const { match, players } = play({ wreckers: [1] });
  const [echo, wrecker, living] = players as [Player, Player, Player];
  wait(match, STRIKE_REST);
  Object.assign(wrecker, GRASS);
  Object.assign(echo, GRASS);
  strike(match, wrecker);

  const seenBy = (viewer: Player) => snapshotFor(viewer, match).players.map((player) => player.id);
  assert.ok(!seenBy(living).includes(echo.id));
  assert.ok(!seenBy(wrecker).includes(echo.id), "not even the Wrecker who did it");
  assert.equal(seenBy(echo).length, players.length);

  // The Echo works on. For the living, not one byte changes.
  const post = new Post();
  post.next(living, match);
  const [before] = post.next(living, match);
  Object.assign(echo, nextStep(echo.jobs[0]!)!);
  assert.ok(startWork(match, echo), "Echoes can still do their jobs");
  assert.deepEqual(post.next(living, match), [before]);
  assert.equal(statusFor(echo, match).role, "keeper");
  assert.deepEqual(statusFor(echo, match).fellowWreckers, [], "an Echo learns no roles");
});

test("a bystander cannot tell which of two Wreckers struck", () => {
  const messages = (striker: number) => {
    const { match, players } = play({ wreckers: [1, 2], count: 8 });
    wait(match, STRIKE_REST);
    for (const i of [0, 1, 2]) Object.assign(players[i]!, GRASS);
    assert.ok(strike(match, players[striker]!));
    return new Post().next(players[3]!, match);
  };
  assert.deepEqual(messages(1), messages(2));
});
