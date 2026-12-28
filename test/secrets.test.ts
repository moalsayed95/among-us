// The promise of chapter 4: a Keeper's browser cannot tell who the Wreckers are.
//
// Searching the messages for the word "wrecker" is not enough, because a secret
// can hide in an order, a number or a missing field. So we play the same match
// twice and only change who the Wreckers are. If a Keeper receives exactly the
// same bytes both times, there is nothing in them to find, however clever the cheat.
import assert from "node:assert/strict";
import { test } from "node:test";
import { addPlayer, addStep, advance, createMatch, startMatch } from "../server/match.ts";
import { viewFor } from "../server/view.ts";
import type { Snapshot } from "../shared/protocol.ts";

const PLAYERS = 8;
const TICKS = 600; // 30 seconds, including the deal

/** Play a match with these Wreckers. Returns every message each player got. */
function play(wreckers: number[]): string[][] {
  const match = createMatch();
  const players = Array.from({ length: PLAYERS }, () => addPlayer(match)!);
  startMatch(match, players[0]!);
  players.forEach((player, i) => (player.role = wreckers.includes(i) ? "wrecker" : "keeper"));

  let seed = 7; // the same walks in every match
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const received: string[][] = players.map(() => []);
  for (let number = 1; number <= TICKS; number++) {
    for (const player of players) {
      const keys = { up: random() < 0.4, down: random() < 0.4, left: random() < 0.4, right: random() < 0.4 };
      addStep(player, { number, keys });
    }
    advance(match);
    players.forEach((player, i) => received[i]!.push(JSON.stringify(viewFor(player, match))));
  }
  return received;
}

test("a Keeper receives the same bytes whoever the Wreckers are", () => {
  const keeper = 0;
  const before = play([1, 2])[keeper];
  for (let a = 1; a < PLAYERS; a++) {
    for (let b = a + 1; b < PLAYERS; b++) {
      assert.deepEqual(play([a, b])[keeper], before, `Wreckers ${a} and ${b}`);
    }
  }
});

test("a Wrecker knows the other Wrecker, and a Keeper knows only their own role", () => {
  const received = play([2, 5]);
  const last = received.map((messages) => JSON.parse(messages.at(-1)!) as Snapshot);
  const ids = last.map((snapshot) => snapshot.you);
  last.forEach((snapshot, i) => {
    const isWrecker = i === 2 || i === 5;
    assert.equal(snapshot.role, isWrecker ? "wrecker" : "keeper");
    assert.deepEqual(snapshot.fellowWreckers, isWrecker ? [ids[i === 2 ? 5 : 2]] : []);
  });
});
