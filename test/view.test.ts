import assert from "node:assert/strict";
import { test } from "node:test";
import { addPlayer, addStep, createMatch } from "../server/match.ts";
import { viewFor } from "../server/view.ts";

test("each player is told which bird is theirs", () => {
  const match = createMatch();
  const a = addPlayer(match)!;
  const b = addPlayer(match)!;
  assert.equal(viewFor(a, match).you, a.id);
  assert.equal(viewFor(b, match).you, b.id);
});

test("nobody receives the steps another player is about to take", () => {
  const match = createMatch();
  const a = addPlayer(match)!;
  const b = addPlayer(match)!;
  addStep(b, { number: 987654, keys: { up: false, down: false, left: true, right: false } });
  const sent = JSON.stringify(viewFor(a, match));
  assert.ok(!sent.includes("left"));
  assert.ok(!sent.includes("987654"));
});

// Roles arrive in chapter 4. This proves today that adding one cannot leak it.
test("a secret added to the server state later does not leak", () => {
  const match = createMatch();
  const a = addPlayer(match)!;
  const b = addPlayer(match)!;
  Object.assign(b, { role: "SECRET" });
  Object.assign(match, { wreckers: ["SECRET"] });
  assert.ok(!JSON.stringify(viewFor(a, match)).includes("SECRET"));
});
