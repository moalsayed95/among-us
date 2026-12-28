import assert from "node:assert/strict";
import { test } from "node:test";
import { parseClientMessage } from "../shared/protocol.ts";

const keys = { up: true, down: false, left: false, right: false };

test("a real input message is accepted", () => {
  assert.deepEqual(parseClientMessage(JSON.stringify({ type: "input", keys })), {
    type: "input",
    keys,
  });
});

test("extra fields are dropped, so a browser cannot claim a position", () => {
  const cheat = { type: "input", keys: { ...keys, speed: 99 }, x: 5000, y: 5000 };
  assert.deepEqual(parseClientMessage(JSON.stringify(cheat)), { type: "input", keys });
});

test("anything else is refused", () => {
  const bad = [
    "",
    "hello",
    "null",
    "[]",
    "{}",
    '{"type":"teleport","x":1,"y":1}',
    '{"type":"input"}',
    '{"type":"input","keys":null}',
    '{"type":"input","keys":{"up":1,"down":0,"left":0,"right":0}}',
  ];
  for (const text of bad) assert.equal(parseClientMessage(text), null, text);
});
