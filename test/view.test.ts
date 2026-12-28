import assert from "node:assert/strict";
import { test } from "node:test";
import { addPlayer, addStep, createMatch } from "../server/match.ts";
import { Post, statusFor } from "../server/view.ts";

test("each player is told which bird is theirs", () => {
  const match = createMatch();
  const a = addPlayer(match)!;
  const b = addPlayer(match)!;
  assert.equal(statusFor(a, match).you, a.id);
  assert.equal(statusFor(b, match).you, b.id);
});

test("nobody receives the steps another player is about to take", () => {
  const match = createMatch();
  const a = addPlayer(match)!;
  const b = addPlayer(match)!;
  addStep(b, { number: 987654, keys: { up: false, down: false, left: true, right: false } });
  const sent = new Post().next(a, match).join();
  assert.ok(!sent.includes("left"));
  assert.ok(!sent.includes("987654"));
});

test("a secret added to the server state later does not leak", () => {
  const match = createMatch();
  const a = addPlayer(match)!;
  const b = addPlayer(match)!;
  Object.assign(b, { plan: "SECRET" });
  Object.assign(match, { plans: ["SECRET"] });
  assert.ok(!new Post().next(a, match).join().includes("SECRET"));
});

test("a status is sent when it changes, and a snapshot every time", () => {
  const match = createMatch();
  const a = addPlayer(match)!;
  const post = new Post();
  const types = () => post.next(a, match).map((message) => JSON.parse(message).type);
  assert.deepEqual(types(), ["status", "snapshot"]);
  assert.deepEqual(types(), ["snapshot"]);
  addPlayer(match);
  assert.deepEqual(types(), ["status", "snapshot"]);
});
