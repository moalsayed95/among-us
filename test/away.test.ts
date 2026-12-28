// A lost connection: how long the bird waits, and what can happen to it meanwhile.
import assert from "node:assert/strict";
import { test } from "node:test";
import { comeBack, goAway } from "../server/away.ts";
import { startWork } from "../server/jobs.ts";
import { addPlayer, addStep, advance, createMatch } from "../server/match.ts";
import { strike } from "../server/strike.ts";
import { snapshotFor } from "../server/view.ts";
import { nextStep } from "../shared/jobs.ts";
import { LOBBY_SEAT_TICKS, SEAT_TICKS } from "../shared/seat.ts";
import { play, rest, wait } from "./running.ts";

const left = { up: false, down: false, left: true, right: false };

test("in a match, a bird waits a minute for its player", () => {
  const { match, players } = play({ wreckers: [0], count: 6 });
  goAway(match, players[3]!);
  wait(match, SEAT_TICKS - 1);
  assert.ok(match.players.has(players[3]!.id));
  wait(match, 1);
  assert.ok(!match.players.has(players[3]!.id));
  assert.equal(match.phase, "roaming", "the others play on");
});

test("whoever comes back in time stays", () => {
  const { match, players } = play({ wreckers: [0], count: 6 });
  goAway(match, players[3]!);
  wait(match, SEAT_TICKS - 1);
  comeBack(players[3]!);
  wait(match, SEAT_TICKS);
  assert.ok(match.players.has(players[3]!.id));
});

test("in the lobby the others wait only a few seconds", () => {
  const match = createMatch();
  const [host, next] = [addPlayer(match)!, addPlayer(match)!];
  goAway(match, host);
  wait(match, LOBBY_SEAT_TICKS);
  assert.deepEqual([...match.players.values()], [next]);
});

test("pulling out the cable does not save you", () => {
  const { match, players } = play({ wreckers: [0] });
  rest(match);
  const [wrecker, victim] = players;
  goAway(match, victim!);
  Object.assign(victim!, { x: wrecker!.x + 20, y: wrecker!.y });
  for (const other of players.slice(2)) Object.assign(other, { x: 0, y: 0 });
  assert.equal(strike(match, wrecker!), true);
  assert.equal(victim!.alive, false);
});

test("a job stops with the connection, because nobody holds the key", () => {
  const { match, players } = play({ wreckers: [0] });
  const keeper = players[1]!;
  const { x, y } = nextStep(keeper.jobs[0]!)!;
  Object.assign(keeper, { x, y });
  assert.equal(startWork(match, keeper), true);
  goAway(match, keeper);
  assert.equal(keeper.work, null);
});

test("steps count on after a reload, and waiting ones are not walked", () => {
  const { match, players } = play({ wreckers: [0] });
  const bird = players[1]!;
  for (let number = 1; number <= 8; number++) addStep(bird, { number, keys: left });
  goAway(match, bird);
  const { x } = bird;
  wait(match, 5);
  assert.equal(bird.x, x);

  // The new browser reads this number from its first snapshot.
  comeBack(bird);
  const { lastStep } = snapshotFor(bird, match);
  assert.equal(lastStep, 8);
  addStep(bird, { number: lastStep + 1, keys: left });
  advance(match);
  assert.ok(bird.x < x);
});
