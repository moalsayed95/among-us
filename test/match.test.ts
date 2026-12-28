// The server decides how fast time passes, however many steps a browser sends.
import assert from "node:assert/strict";
import { test } from "node:test";
import { addPlayer, addStep, advance, createMatch, type Player } from "../server/match.ts";
import { STEP_SECONDS, TICKS_PER_SECOND, WALK_SPEED } from "../shared/world.ts";

const right = { up: false, down: false, left: false, right: true };
const oneStep = WALK_SPEED * STEP_SECONDS;

/** A player with a clear path to the right. */
function setUp() {
  const match = createMatch();
  const player = addPlayer(match)!;
  Object.assign(player, { x: 1300, y: 1570 });
  return { match, player };
}

function sendSteps(player: Player, from: number, count: number): void {
  for (let i = 0; i < count; i++) addStep(player, { number: from + i, keys: right });
}

test("one step per tick, and the server says which step it did", () => {
  const { match, player } = setUp();
  for (let number = 1; number <= 5; number++) {
    sendSteps(player, number, 1);
    advance(match);
    assert.equal(player.lastStep, number);
  }
  assert.ok(Math.abs(player.x - (1300 + 5 * oneStep)) < 0.001);
});

test("steps that arrive late and together are all done", () => {
  const { match, player } = setUp();
  for (let i = 0; i < 6; i++) advance(match); // nothing arrives for 300 ms
  sendSteps(player, 1, 6);
  for (let i = 0; i < 6; i++) advance(match);
  assert.equal(player.lastStep, 6);
  assert.ok(Math.abs(player.x - (1300 + 6 * oneStep)) < 0.001);
});

test("sending steps ten times too fast gains almost nothing", () => {
  const { match, player } = setUp();
  const seconds = 60;
  let walked = 0;
  let number = 1;
  for (let tick = 0; tick < seconds * TICKS_PER_SECOND; tick++) {
    sendSteps(player, number, 10);
    number += 10;
    player.x = 400; // so that no wall gets in the way
    advance(match);
    walked += player.x - 400;
  }
  const fair = WALK_SPEED * seconds;
  assert.ok(walked < fair * 1.06, `${Math.round((walked / fair) * 100)}% of a fair distance`);
});

test("a repeated or old step is ignored", () => {
  const { match, player } = setUp();
  sendSteps(player, 5, 1);
  sendSteps(player, 5, 1);
  sendSteps(player, 3, 1);
  for (let i = 0; i < 5; i++) advance(match);
  assert.ok(Math.abs(player.x - (1300 + oneStep)) < 0.001);
});
