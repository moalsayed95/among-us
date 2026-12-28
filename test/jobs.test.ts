import assert from "node:assert/strict";
import { test } from "node:test";
import { countJobs, startWork, stopWork } from "../server/jobs.ts";
import { addPlayer, addStep, advance, createMatch, DEALING_TICKS, startMatch } from "../server/match.ts";
import { statusFor } from "../server/view.ts";
import { isDone, JOB_REACH, JOBS, JOBS_EACH, jobWithinReach, nextStep } from "../shared/jobs.ts";
import { placeName } from "../shared/map.ts";
import { TICKS_PER_SECOND } from "../shared/ticks.ts";
import { TIDE_TICKS } from "../shared/tide.ts";
import { isFree } from "../shared/world.ts";

const right = { up: false, down: false, left: false, right: true };

/** A running match in which player 1 is the Wrecker. */
function running() {
  const match = createMatch();
  const players = Array.from({ length: 4 }, () => addPlayer(match)!);
  startMatch(match, players[0]!);
  players.forEach((player, i) => (player.role = i === 1 ? "wrecker" : "keeper"));
  for (let i = 0; i < DEALING_TICKS; i++) advance(match);
  return { match, players, keeper: players[0]!, wrecker: players[1]! };
}

type Running = ReturnType<typeof running>;

/** Stand at the next step of the first job and do it. */
function doFirstJob(match: Running["match"], player: Running["keeper"]): void {
  while (!isDone(player.jobs[0]!)) {
    const step = nextStep(player.jobs[0]!)!;
    Object.assign(player, { x: step.x, y: step.y });
    player.jobs = [player.jobs[0]!];
    assert.ok(startWork(match, player));
    for (let i = 0; i < step.seconds * TICKS_PER_SECOND; i++) advance(match);
  }
}

test("every job can be reached, in the room it says", () => {
  for (const { name, steps } of JOBS) {
    for (const step of steps) {
      assert.ok(isFree(step, "low") && isFree(step, "high"), `${name}: ${step.what}`);
      assert.ok(placeName(step).includes(step.place) || step.place === "Cottage", `${name}: ${step.place}`);
    }
  }
});

test("nobody can work through a wall", () => {
  const stove = JOBS.findIndex((job) => job.name === "Bank up the stove");
  const jobs = [{ id: stove, step: 0 }];
  assert.ok(jobWithinReach({ x: 820, y: 560 }, jobs));
  for (const { steps } of JOBS) {
    for (const step of steps) {
      if (["Signal mast", "Tide pools"].includes(step.place)) continue;
      for (let turn = 0; turn < 24; turn++) {
        const angle = (turn / 24) * Math.PI * 2;
        const spot = { x: step.x + Math.cos(angle) * JOB_REACH * 0.99, y: step.y + Math.sin(angle) * JOB_REACH * 0.99 };
        if (!isFree(spot, "low") || placeName(spot) === placeName(step)) continue;
        const job = { id: JOBS.findIndex((other) => other.steps.includes(step)), step: 0 };
        job.step = JOBS[job.id]!.steps.indexOf(step);
        // A doorway is fine. Anything else outside the room must be out of reach.
        if (jobWithinReach(spot, [job])) assert.equal(placeName(spot), "Open ground");
      }
    }
  }
});

test("everyone gets different jobs, and as many as everyone else", () => {
  const { players } = running();
  for (const { jobs } of players) {
    assert.equal(jobs.length, JOBS_EACH);
    assert.equal(new Set(jobs.map((job) => job.id)).size, JOBS_EACH);
  }
});

test("a job takes its time, and letting go starts it over", () => {
  const { match, keeper } = running();
  const step = nextStep(keeper.jobs[0]!)!;
  Object.assign(keeper, { x: step.x, y: step.y });
  keeper.jobs = [keeper.jobs[0]!];
  const ticks = step.seconds * TICKS_PER_SECOND;

  startWork(match, keeper);
  for (let i = 0; i < ticks - 1; i++) advance(match);
  assert.equal(keeper.jobs[0]!.step, 0);
  stopWork(keeper);
  advance(match);
  assert.equal(keeper.jobs[0]!.step, 0, "let go one tick too early");

  startWork(match, keeper);
  for (let i = 0; i < ticks; i++) advance(match);
  assert.equal(keeper.jobs[0]!.step, 1);
});

test("walking off stops the work, but steps from before it do not", () => {
  const { match, keeper } = running();
  const step = nextStep(keeper.jobs[0]!)!;
  Object.assign(keeper, { x: step.x, y: step.y });
  addStep(keeper, { number: 1, keys: right });
  startWork(match, keeper);
  advance(match);
  assert.ok(keeper.work, "step 1 was on its way before the key was pressed");
  addStep(keeper, { number: 2, keys: right });
  advance(match);
  assert.equal(keeper.work, null);
});

test("nobody can work from far away, or before the match begins", () => {
  const { match, keeper } = running();
  Object.assign(keeper, { x: 1300, y: 1570 });
  assert.equal(startWork(match, keeper), false);
  match.phase = "lobby";
  Object.assign(keeper, nextStep(keeper.jobs[0]!)!);
  assert.equal(startWork(match, keeper), false);
});

test("a Wrecker's jobs look finished to them but never feed the lamp", () => {
  const { match, keeper, wrecker } = running();
  doFirstJob(match, wrecker);
  assert.ok(isDone(statusFor(wrecker, match).jobs[0]!));
  assert.equal(countJobs(match).done, 0);
  doFirstJob(match, keeper);
  assert.equal(countJobs(match).done, 1);
});

test("the lamp is only read when the tide turns", () => {
  const { match, keeper, wrecker } = running();
  doFirstJob(match, keeper);
  assert.equal(statusFor(wrecker, match).lamp.done, 0);
  while (match.tick < TIDE_TICKS) advance(match);
  assert.equal(statusFor(wrecker, match).lamp.done, 1);
});
