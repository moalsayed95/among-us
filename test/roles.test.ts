import assert from "node:assert/strict";
import { test } from "node:test";
import { addPlayer, createMatch, endMatch, startMatch } from "../server/match.ts";
import { dealRoles } from "../server/roles.ts";
import { MAX_PLAYERS, MIN_PLAYERS } from "../shared/protocol.ts";

function matchWith(count: number) {
  const match = createMatch();
  const players = Array.from({ length: count }, () => addPlayer(match)!);
  return { match, players };
}

test("small matches hide one Wrecker, big ones hide two", () => {
  for (let count = MIN_PLAYERS; count <= MAX_PLAYERS; count++) {
    const { match, players } = matchWith(count);
    dealRoles(match);
    const wreckers = players.filter((player) => player.role === "wrecker").length;
    const keepers = players.filter((player) => player.role === "keeper").length;
    assert.equal(wreckers, count < 7 ? 1 : 2, `${count} players`);
    assert.equal(keepers, count - wreckers);
  }
});

// If the host or the puffin were a Wrecker more often, players would notice.
test("every bird is a Wrecker equally often", () => {
  const { match, players } = matchWith(10);
  const deals = 20_000;
  const times = new Map(players.map((player) => [player, 0]));
  for (let i = 0; i < deals; i++) {
    dealRoles(match);
    for (const player of players) {
      if (player.role === "wrecker") times.set(player, times.get(player)! + 1);
    }
  }
  // Two of ten birds, so 4000 each. Chance alone stays well within 400 of that.
  for (const count of times.values()) assert.ok(Math.abs(count - deals / 5) < 400, `${count}`);
});

test("starting a match deals roles, and ending it takes them back", () => {
  const { match, players } = matchWith(MIN_PLAYERS);
  assert.ok(players.every((player) => player.role === null));
  startMatch(match, players[0]!);
  assert.ok(players.every((player) => player.role !== null));
  endMatch(match, players[0]!);
  assert.ok(players.every((player) => player.role === null));
});
