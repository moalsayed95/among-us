// The promise of chapter 4: a Keeper's browser cannot tell who the Wreckers are.
//
// Searching the messages for the word "wrecker" is not enough, because a secret
// can hide in an order, a number or a missing field. So we play the same match
// twice and only change who the Wreckers are. If a Keeper receives exactly the
// same bytes both times, there is nothing in them to find, however clever the cheat.
import assert from "node:assert/strict";
import { test } from "node:test";
import { addPlayer, addStep, advance, createMatch, startMatch } from "../server/match.ts";
import { comeBack, goAway } from "../server/away.ts";
import { startWork } from "../server/jobs.ts";
import { nextStep } from "../shared/jobs.ts";
import { TIDE_TICKS } from "../shared/tide.ts";
import { Post } from "../server/view.ts";
import type { ServerMessage, Status } from "../shared/protocol.ts";

const PLAYERS = 8;
const TICKS = TIDE_TICKS - 1; // until the lamp is read for the first time

/**
 * Play a match with these Wreckers. Returns every message each player got. With
 * `reloads`, somebody loses the connection every second and comes back a second later.
 */
function play(wreckers: number[], ticks = TICKS, reloads = false): string[][] {
  const match = createMatch();
  const players = Array.from({ length: PLAYERS }, () => addPlayer(match)!);
  let seed = 7; // the same jobs and the same walks in every match
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  startMatch(match, players[0]!, (limit) => Math.floor(random() * limit));
  players.forEach((player, i) => (player.role = wreckers.includes(i) ? "wrecker" : "keeper"));

  const received: string[][] = players.map(() => []);
  const posts = players.map(() => new Post());
  for (let number = 1; number <= ticks; number++) {
    for (const [i, player] of players.entries()) {
      // Now and then everybody does a job, or pretends to.
      const job = player.jobs.find((job) => nextStep(job));
      if (match.phase === "roaming" && job && (number + i * 37) % 300 === 0) {
        const { x, y } = nextStep(job)!;
        Object.assign(player, { x, y });
        startWork(match, player);
      }
      if (player.work) continue;
      const keys = { up: random() < 0.4, down: random() < 0.4, left: random() < 0.4, right: random() < 0.4 };
      addStep(player, { number, keys });
    }
    if (reloads && number % 20 === 0) {
      const who = (number / 20) % PLAYERS;
      const back = (who + PLAYERS - 1) % PLAYERS;
      goAway(match, players[who]!);
      if (players[back]!.awaySince !== null) comeBack(players[back]!);
      posts[back] = new Post(); // a new connection has been told nothing yet
    }
    advance(match);
    players.forEach((player, i) => received[i]!.push(...posts[i]!.next(player, match)));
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

test("losing the connection and coming back teaches a Keeper nothing", () => {
  const before = play([1, 2], TICKS, true)[0];
  for (const wreckers of [[1, 7], [3, 4], [5, 6], [2, 7]]) {
    assert.deepEqual(play(wreckers, TICKS, true)[0], before, `Wreckers ${wreckers}`);
  }
});

test("a Wrecker knows the other Wrecker, and a Keeper knows only their own role", () => {
  const received = play([2, 5]);
  const last = received.map((messages) => {
    const parsed = messages.map((text) => JSON.parse(text) as ServerMessage);
    return parsed.findLast((message): message is Status => message.type === "status")!;
  });
  const ids = last.map((status) => status.you);
  last.forEach((status, i) => {
    const isWrecker = i === 2 || i === 5;
    assert.equal(status.role, isWrecker ? "wrecker" : "keeper");
    assert.deepEqual(status.fellowWreckers, isWrecker ? [ids[i === 2 ? 5 : 2]] : []);
  });
});

test("when the tide turns, the lamp is the only thing that depends on the roles", () => {
  const [a, b] = [play([1, 2], TIDE_TICKS + 20)[0]!, play([3, 4], TIDE_TICKS + 20)[0]!];
  const withoutLamp = (text: string) => text.replace(/"lamp":\{[^}]*\}/, "");
  assert.deepEqual(a.map(withoutLamp), b.map(withoutLamp));
});
