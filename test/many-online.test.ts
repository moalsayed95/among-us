// Fifty players in five rooms at once, over real connections that keep breaking.
import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo, Socket } from "node:net";
import { test } from "node:test";
import { Connection } from "../client/connection.ts";
import { Brain } from "../scripts/brain.ts";
import { createGameServer } from "../server/server.ts";
import { MAX_PLAYERS, type Status } from "../shared/protocol.ts";
import { STEP_SECONDS } from "../shared/ticks.ts";

const ROOMS = ["MANYA", "MANYB", "MANYC", "MANYD", "MANYE"];
const PLAY_MS = 6000;

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The browser's own connection, with a practice bird behind it. */
class Browser {
  secret: string | null = null;
  brain = new Brain();
  returns = 0;
  refused = 0;
  /** Everything about this bird that may never change during a match. */
  self = new Set<string>();
  connection: Connection;

  constructor(address: string) {
    this.connection = new Connection(address, {
      seat: () => this.secret,
      onMessage: (message) => {
        if (message.type === "seat") {
          if (this.secret) this.returns += 1;
          this.secret = message.secret;
          this.brain = new Brain();
        }
        if (message.type === "status" && message.role) this.self.add(selfIn(message));
        this.brain.hear(message);
      },
      onLost: () => {},
      onRefused: (_, code) => (this.refused = code),
    });
  }
}

const selfIn = ({ you, role, fellowWreckers, jobs }: Status) =>
  JSON.stringify([you, role, fellowWreckers, jobs.map(({ id }) => id)]);

test("fifty players keep their birds through broken connections", async (t) => {
  const server = createGameServer();
  const cables = new Set<Socket>();
  server.on("connection", (cable: Socket) => {
    cables.add(cable);
    cable.on("close", () => cables.delete(cable));
  });
  server.listen(0);
  await once(server, "listening");
  const address = `ws://localhost:${(server.address() as AddressInfo).port}/ws?room=`;

  const browsers = ROOMS.flatMap((room) => Array.from({ length: MAX_PLAYERS }, () => new Browser(address + room)));
  const acting = setInterval(() => {
    for (const { brain, connection } of browsers) for (const wish of brain.act()) connection.send(wish);
  }, STEP_SECONDS * 1000);
  const isFull = () => browsers.every(({ brain }) => brain.status?.crew.length === MAX_PLAYERS);
  while (!isFull()) await pause(50);
  for (const { brain, connection } of browsers) {
    if (brain.status!.host === brain.status!.you) connection.send({ type: "start" });
  }

  let cuts = 0;
  const storm = setInterval(() => {
    const [cable] = [...cables].sort(() => Math.random() - 0.5);
    cable?.destroy();
    cuts += 1;
  }, 100);
  await pause(PLAY_MS);
  clearInterval(storm);
  await pause(1500); // time for the last ones to come back
  clearInterval(acting);
  for (const { connection } of browsers) connection.stop();
  server.close();
  for (const cable of cables) cable.destroy();

  const returns = browsers.reduce((sum, one) => sum + one.returns, 0);
  t.diagnostic(`${browsers.length} players, ${cuts} cables cut, ${returns} returns`);
  assert.ok(returns > 20);
  for (const { self, refused, brain } of browsers) {
    assert.equal(refused, 0, "nobody is turned away");
    assert.equal(self.size, 1, "the same bird, role and jobs all the time");
    assert.equal(brain.status!.crew.length, MAX_PLAYERS);
  }
});
