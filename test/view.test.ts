import assert from "node:assert/strict";
import { test } from "node:test";
import { addPlayer, createMatch } from "../server/match.ts";
import { viewFor } from "../server/view.ts";

test("each player is told which bird is theirs", () => {
  const match = createMatch();
  const a = addPlayer(match)!;
  const b = addPlayer(match)!;
  assert.equal(viewFor(a, match).you, a.id);
  assert.equal(viewFor(b, match).you, b.id);
});

test("nobody receives the keys another player is holding", () => {
  const match = createMatch();
  const a = addPlayer(match)!;
  addPlayer(match)!.keys.left = true;
  assert.ok(!JSON.stringify(viewFor(a, match)).includes("keys"));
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
