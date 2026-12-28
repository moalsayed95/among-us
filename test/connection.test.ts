// The browser's connection against a real server that we break on purpose.
import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo, Socket } from "node:net";
import { after, before, test } from "node:test";
import { WebSocketServer } from "ws";
import { Connection, waitBefore } from "../client/connection.ts";
import { createGameServer } from "../server/server.ts";
import { CLOSE, type ServerMessage, type Status } from "../shared/protocol.ts";

const server = createGameServer();
const cables = new Set<Socket>();
const open: Connection[] = [];
let address = "";

before(async () => {
  server.on("connection", (cable: Socket) => cables.add(cable));
  server.listen(0);
  await once(server, "listening");
  address = `ws://localhost:${(server.address() as AddressInfo).port}/ws?room=`;
});
after(() => {
  for (const connection of open) connection.stop();
  for (const cable of cables) cable.destroy();
  server.close();
});

/** A browser, as far as the connection can tell. */
function browser(url: string) {
  const page = { secret: null as string | null, status: null as Status | null, lost: 0, refused: 0 };
  const connection = new Connection(url, {
    seat: () => page.secret,
    onMessage: (message: ServerMessage) => {
      if (message.type === "seat") page.secret = message.secret;
      if (message.type === "status") page.status = message;
    },
    onLost: () => {
      page.lost += 1;
      page.status = null;
    },
    onRefused: (_, code) => (page.refused = code),
  });
  open.push(connection);
  return { page, connection };
}

async function until(done: () => boolean): Promise<void> {
  const end = performance.now() + 9000;
  while (!done()) {
    assert.ok(performance.now() < end, "it never happened");
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

test("when the cable breaks, the same bird comes back by itself", async () => {
  const { page } = browser(`${address}CABLE`);
  await until(() => page.status !== null);
  const { you } = page.status!;
  for (const cable of cables) cable.destroy();
  await until(() => page.lost === 1);
  await until(() => page.status !== null);
  assert.equal(page.status!.you, you);
});

test("a second window takes the bird over, and the first one does not fight back", async () => {
  const first = browser(`${address}WINDOW`);
  await until(() => first.page.status !== null);
  const second = browser(`${address}WINDOW`);
  second.page.secret = first.page.secret;
  await until(() => first.page.refused === CLOSE.movedAway);
  await until(() => second.page.status !== null);
  await new Promise((resolve) => setTimeout(resolve, 1200));
  assert.equal(first.page.lost + second.page.lost + second.page.refused, 0);
});

test("a server that goes silent counts as gone", async () => {
  let visits = 0;
  const silent = new WebSocketServer({ port: 0 });
  silent.on("connection", () => (visits += 1));
  await once(silent, "listening");
  const { page, connection } = browser(`ws://localhost:${(silent.address() as AddressInfo).port}`);
  await until(() => page.lost === 1 && visits === 2);
  connection.stop();
  for (const socket of silent.clients) socket.terminate();
  silent.close();
});

test("the waits get longer, stop at five seconds, and differ between players", () => {
  const longest = [0, 1, 2, 3, 4, 20].map((attempt) => waitBefore(attempt, () => 1));
  assert.deepEqual(longest, [500, 1000, 2000, 4000, 5000, 5000]);
  assert.equal(waitBefore(2, () => 0), 1000);
});
