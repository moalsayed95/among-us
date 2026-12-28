// Every message is checked against the phase the match is in.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addPlayer,
  addStep,
  advance,
  createMatch,
  DEALING_TICKS,
  endMatch,
  hostOf,
  startMatch,
} from "../server/match.ts";
import { MAX_PLAYERS, MIN_PLAYERS } from "../shared/protocol.ts";
import { startingPlace } from "../shared/world.ts";

const down = { up: false, down: true, left: false, right: false };

function matchWith(count: number) {
  const match = createMatch();
  const players = Array.from({ length: count }, () => addPlayer(match)!);
  return { match, players };
}

test("only the host can start, and only with enough birds", () => {
  const { match, players } = matchWith(MIN_PLAYERS - 1);
  assert.equal(startMatch(match, players[0]!), false);
  const last = addPlayer(match)!;
  assert.equal(startMatch(match, last), false);
  assert.equal(match.phase, "lobby");
  assert.equal(startMatch(match, players[0]!), true);
  assert.equal(match.phase, "dealing");
  assert.equal(startMatch(match, players[0]!), false, "it is already running");
});

test("when the host leaves, the next player takes over", () => {
  const { match, players } = matchWith(3);
  match.players.delete(players[0]!.id);
  assert.equal(hostOf(match), players[1]);
});

test("nobody moves while roles are dealt, and then the match begins", () => {
  const { match, players } = matchWith(MIN_PLAYERS);
  const [host, walker] = players as [typeof players[0], typeof players[0]];
  walker.x += 60;
  startMatch(match, host);
  const place = startingPlace(walker.bird, MAX_PLAYERS);
  for (let number = 1; number < DEALING_TICKS; number++) {
    addStep(walker, { number, keys: down });
    advance(match);
  }
  assert.deepEqual({ x: walker.x, y: walker.y }, place);
  assert.equal(walker.lastStep, DEALING_TICKS - 1, "the steps count as answered");

  advance(match);
  assert.equal(match.phase, "roaming");
  addStep(walker, { number: DEALING_TICKS, keys: down });
  advance(match);
  assert.ok(walker.y > place.y);
});

test("only the host can end a match", () => {
  const { match, players } = matchWith(MIN_PLAYERS);
  startMatch(match, players[0]!);
  assert.equal(endMatch(match, players[1]!), false);
  assert.equal(endMatch(match, players[0]!), true);
  assert.equal(match.phase, "lobby");
});
