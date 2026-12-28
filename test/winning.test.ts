import assert from "node:assert/strict";
import { test } from "node:test";
import { advance, endMatch, hostOf, removePlayer } from "../server/match.ts";
import { report, vote } from "../server/meeting.ts";
import { strike } from "../server/strike.ts";
import { statusFor } from "../server/view.ts";
import { JOBS } from "../shared/jobs.ts";
import { TALK_TICKS, VERDICT_TICKS } from "../shared/meeting.ts";
import { STRIKE_REST } from "../shared/strike.ts";
import { play, wait } from "./running.ts";

const GRASS = { x: 1300, y: 1570 };

test("the Wreckers win once they are as many as the Keepers", () => {
  const { match, players } = play({ wreckers: [1] });
  for (const player of players) Object.assign(player, GRASS);
  for (const left of [2, 1]) {
    wait(match, STRIKE_REST);
    assert.equal(match.phase, "roaming", `${left + 1} Keepers left`);
    assert.ok(strike(match, players[1]!));
    advance(match);
  }
  assert.equal(match.phase, "over");
  assert.deepEqual(match.outcome, { winner: "wrecker", reason: "outnumbered" });
});

test("the Keepers win when every job is done, also the jobs of an Echo", () => {
  const { match, players } = play({ wreckers: [1], count: 5 });
  const finish = (i: number) => {
    for (const job of players[i]!.jobs) job.step = JOBS[job.id]!.steps.length;
  };
  players[0]!.alive = false;
  for (const i of [1, 2, 3, 4]) finish(i);
  advance(match);
  assert.equal(match.phase, "roaming", "the Echo has not finished");
  finish(0);
  advance(match);
  assert.deepEqual(match.outcome, { winner: "keeper", reason: "lamp" });
});

test("the Keepers win when the last Wrecker is rowed away, after the verdict", () => {
  const { match, players } = play({ wreckers: [1], count: 5 });
  wait(match, STRIKE_REST);
  Object.assign(players[0]!, GRASS);
  Object.assign(players[1]!, GRASS);
  strike(match, players[1]!);
  assert.ok(report(match, players[1]!), "a Wrecker may report their own work");
  wait(match, TALK_TICKS);
  for (const player of players.slice(1)) vote(match, player, players[1]!.id);
  assert.equal(match.phase, "verdict");
  wait(match, VERDICT_TICKS);
  assert.deepEqual(match.outcome, { winner: "keeper", reason: "caught" });
});

test("the match ends when the only Wrecker closes the page", () => {
  const { match, players } = play({ wreckers: [1] });
  removePlayer(match, players[1]!);
  advance(match);
  assert.equal(match.outcome?.reason, "caught");
});

test("roles come out at the end and not a moment sooner", () => {
  const { match, players } = play({ wreckers: [1] });
  assert.equal(statusFor(players[0]!, match).outcome, null);
  removePlayer(match, players[2]!);
  removePlayer(match, players[3]!);
  advance(match);
  assert.deepEqual(statusFor(players[0]!, match).outcome!.wreckers, [players[1]!.id]);
});

test("the next match starts clean", () => {
  const { match, players } = play({ wreckers: [1] });
  Object.assign(players[0]!, { alive: false, hasRung: true });
  removePlayer(match, players[1]!);
  advance(match);
  assert.equal(match.phase, "over");
  assert.ok(endMatch(match, hostOf(match)!));
  const { phase, outcome, meeting, lanterns } = match;
  assert.deepEqual({ phase, outcome, meeting, lanterns }, { phase: "lobby", outcome: null, meeting: null, lanterns: [] });
  assert.ok([...match.players.values()].every((p) => p.alive && !p.hasRung && p.role === null));
});
