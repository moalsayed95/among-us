// A lost connection: how long the bird waits, and what can happen to it meanwhile.
import assert from "node:assert/strict";
import { test } from "node:test";
import { comeBack, goAway } from "../server/away.ts";
import { startWork } from "../server/jobs.ts";
import { addPlayer, addStep, advance, createMatch, type Match, type Player } from "../server/match.ts";
import { strike } from "../server/strike.ts";
import { act } from "../server/act.ts";
import { becomeEcho } from "../server/strike.ts";
import { talkFor } from "../server/talk.ts";
import { snapshotFor, statusFor } from "../server/view.ts";
import { BELL } from "../shared/map.ts";
import { BELL_REST, TALK_TICKS } from "../shared/meeting.ts";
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

test("the others see who is away, but not while birds roam the island", () => {
  const { match, players } = play({ wreckers: [0] });
  const awayFor = (viewer: number) => statusFor(players[viewer]!, match).crew.filter((member) => member.away).length;
  goAway(match, players[1]!);
  assert.equal(awayFor(0), 0, "a Wrecker would know who cannot run");
  callMeeting(match, players[2]!);
  assert.equal(awayFor(0), 1);
  comeBack(players[1]!);
  assert.equal(awayFor(0), 0);
});

test("whoever comes back to a meeting gets the talk they heard, and nothing else", () => {
  const { match, players } = play({ wreckers: [0], count: 6 });
  const [, keeper, echo, other] = players;
  becomeEcho(echo!);
  callMeeting(match, other!);
  act(match, other!, { type: "say", text: "Where were you?" });
  act(match, echo!, { type: "say", text: "It was the Puffin!" });

  // The Keeper is voted off, and only now loses the connection.
  wait(match, TALK_TICKS);
  becomeEcho(keeper!);
  goAway(match, keeper!);
  comeBack(keeper!);
  const heard = (id: number) => talkFor(players[id]!, match)!.lines.map((line) => line.text);
  assert.deepEqual(heard(1), ["Where were you?"]);
  assert.deepEqual(heard(2), ["Where were you?", "It was the Puffin!"]);
});

function callMeeting(match: Match, by: Player): void {
  wait(match, BELL_REST);
  Object.assign(by, { x: BELL.x, y: BELL.y + 60 });
  act(match, by, { type: "ring" });
  assert.equal(match.phase, "meeting");
}
