// Three game servers behind one address, and one of them dies.
import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { Connection } from "../client/connection.ts";
import { createHarbour } from "../server/harbour.ts";
import type { Status } from "../shared/protocol.ts";

const harbour = createHarbour(3);
const open: Connection[] = [];
let site = "";

before(async () => {
  await harbour.ready();
  harbour.server.listen(0);
  await once(harbour.server, "listening");
  site = `localhost:${(harbour.server.address() as AddressInfo).port}`;
});
after(() => {
  for (const connection of open) connection.stop();
  harbour.close();
});

function browser(room: string) {
  const page = { secret: null as string | null, status: null as Status | null, lost: 0 };
  open.push(
    new Connection(`ws://${site}/ws?room=${room}`, {
      seat: () => page.secret,
      onMessage: (message) => {
        if (message.type === "seat") page.secret = message.secret;
        if (message.type === "status") page.status = message;
      },
      onLost: () => {
        page.lost += 1;
        page.status = null;
      },
      onRefused: () => {},
    }),
  );
  return page;
}

async function until(done: () => boolean): Promise<void> {
  const end = performance.now() + 9000;
  while (!done()) {
    assert.ok(performance.now() < end, "it never happened");
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

test("friends meet in the same room, and the rooms are spread over the docks", async () => {
  const rooms = ["DOCKA", "DOCKB", "DOCKC"];
  const pages = [...rooms, ...rooms].map(browser);
  await until(() => pages.every((page) => page.status?.crew.length === 2));
  assert.equal(new Set(rooms.map((room) => harbour.dockOf(room))).size, 3);

  // One process dies, in the middle of everything.
  const dock = harbour.dockOf("DOCKB")!;
  dock.process.kill("SIGKILL");
  await until(() => pages[1]!.lost > 0 && pages[4]!.lost > 0);
  await until(() => pages[1]!.status?.crew.length === 2 && pages[4]!.status?.crew.length === 2);
  assert.notEqual(harbour.dockOf("DOCKB"), dock);
  assert.deepEqual([0, 2, 3, 5].map((i) => pages[i]!.lost), [0, 0, 0, 0], "the other rooms did not notice");
});

test("the page comes through the same address", async () => {
  const page = await fetch(`http://${site}/`);
  assert.match(await page.text(), /<title>Wrecklight/);
  assert.equal((await fetch(`http://${site}/health`)).status, 200);
});
