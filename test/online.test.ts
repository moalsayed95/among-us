// The whole path over real WebSockets: join, press a key, and the other browser
// sees it.
import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { WebSocket } from "ws";
import { createGameServer } from "../server/server.ts";
import { CLOSE, MAX_PLAYERS, MIN_PLAYERS, type ServerMessage, type Snapshot, type Status } from "../shared/protocol.ts";

const server = createGameServer();
const open = new Set<WebSocket>();
let address = "";

before(async () => {
  server.listen(0);
  await once(server, "listening");
  address = `ws://localhost:${(server.address() as AddressInfo).port}/ws`;
});

after(() => {
  for (const socket of open) socket.terminate();
  server.close();
});

function join(room: string, seat: string | null = null): WebSocket {
  const socket = new WebSocket(`${address}?room=${room}`);
  open.add(socket);
  socket.on("open", () => socket.send(JSON.stringify({ type: "hello", seat })));
  socket.on("message", (data) => {
    const message = JSON.parse(String(data)) as ServerMessage;
    if (message.type === "status") statuses.set(socket, message);
    if (message.type === "seat") secrets.set(socket, message.secret);
  });
  return socket;
}

/** What a browser knows: the latest status together with the latest snapshot. */
type Known = Omit<Status, "type"> & Omit<Snapshot, "type">;
const statuses = new WeakMap<WebSocket, Status>();
/** The secret of each one's seat, which a browser keeps for a reload. */
const secrets = new WeakMap<WebSocket, string>();

/** Wait for the first snapshot that matches. */
function snapshotWhere(socket: WebSocket, matches: (s: Known) => boolean): Promise<Known> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("No matching snapshot in 3 s")), 3000);
    const listen = (data: unknown) => {
      const message = JSON.parse(String(data)) as ServerMessage;
      if (message.type !== "snapshot") return;
      const snapshot = { ...statuses.get(socket)!, ...message };
      if (!matches(snapshot)) return;
      clearTimeout(timer);
      socket.off("message", listen);
      resolve(snapshot);
    };
    socket.on("message", listen);
  });
}

const step = (number: number, keys: object) =>
  JSON.stringify({
    type: "input",
    number,
    keys: { up: false, down: false, left: false, right: false, ...keys },
  });

test("one player moves and the other sees it", async () => {
  const a = join("MOVE");
  const b = join("MOVE");
  const start = await snapshotWhere(a, (s) => s.players.length === 2);
  const startX = start.players.find((p) => p.id === start.you)!.x;

  for (let number = 1; number <= 4; number++) a.send(step(number, { left: true }));
  const seen = await snapshotWhere(b, (s) =>
    s.players.some((p) => p.id === start.you && p.x < startX - 20),
  );
  assert.notEqual(seen.you, start.you);
  await snapshotWhere(a, (s) => s.lastStep === 4);
});

test("a browser that claims a position is ignored", async () => {
  const a = join("CHEAT");
  const first = await snapshotWhere(a, () => true);
  a.send(JSON.stringify({ type: "input", x: 1, y: 1 }));
  a.send(JSON.stringify({ type: "position", x: 1, y: 1 }));
  const later = await snapshotWhere(a, (s) => s.tick > first.tick + 3);
  assert.deepEqual(later.players, first.players);
});

test("rooms do not see each other", async () => {
  const a = join("ROOM1");
  const b = join("ROOM2");
  const [one, two] = await Promise.all([
    snapshotWhere(a, (s) => s.tick >= 3),
    snapshotWhere(b, (s) => s.tick >= 3),
  ]);
  assert.equal(one.players.length, 1);
  assert.equal(two.players.length, 1);
});

test("a player who leaves disappears", async () => {
  const a = join("LEAVE");
  const b = join("LEAVE");
  await snapshotWhere(a, (s) => s.players.length === 2);
  b.send(JSON.stringify({ type: "leave" }));
  await snapshotWhere(a, (s) => s.players.length === 1);
});

test("a full room turns the next player away", async () => {
  const birds = Array.from({ length: MAX_PLAYERS }, () => join("FULL"));
  await snapshotWhere(birds[0]!, (s) => s.players.length === MAX_PLAYERS);
  const [code] = await once(join("FULL"), "close");
  assert.equal(code, CLOSE.roomFull);
});

test("the host starts the match, and latecomers are turned away", async () => {
  const birds = Array.from({ length: MIN_PLAYERS }, () => join("START"));
  const all = await snapshotWhere(birds[0]!, (s) => s.players.length === MIN_PLAYERS);
  const snapshots = await Promise.all(birds.map((bird) => snapshotWhere(bird, () => true)));
  const host = birds[snapshots.findIndex((s) => s.you === all.host)]!;
  const guest = birds.find((bird) => bird !== host)!;

  guest.send(JSON.stringify({ type: "start" }));
  const later = await snapshotWhere(guest, (s) => s.tick > all.tick + 5);
  assert.equal(later.phase, "lobby");

  host.send(JSON.stringify({ type: "start" }));
  await snapshotWhere(guest, (s) => s.phase === "dealing");
  const [code] = await once(join("START"), "close");
  assert.equal(code, CLOSE.matchRunning);
});

test("the page finds its styles and fonts, and nothing else is handed out", async () => {
  const site = address.replace("ws:", "http:").replace("/ws", "");
  const page = await (await fetch(site)).text();
  assert.match(page, /href="\/style\.css"/);
  const styles = await fetch(`${site}/style.css`);
  assert.equal(styles.headers.get("content-type"), "text/css; charset=utf-8");
  for (const [, font] of (await styles.text()).matchAll(/url\("([^"]+)"\)/g)) {
    const { status, headers } = await fetch(site + font);
    assert.deepEqual([status, headers.get("content-type")], [200, "font/woff2"]);
  }
  assert.equal((await fetch(`${site}/fonts/LICENSE-figtree.txt`)).status, 404);
});

test("a connection that never says hello is closed", async () => {
  const silent = new WebSocket(`${address}?room=SILENT`);
  open.add(silent);
  await once(silent, "open");
  silent.send(JSON.stringify({ type: "start" }));
  const [code] = await once(silent, "close");
  assert.equal(code, CLOSE.noHello);
});

test("a reload in the middle of a match gives you the same bird back", async () => {
  const birds = Array.from({ length: MIN_PLAYERS }, () => join("RELOAD"));
  const known = await Promise.all(birds.map((bird) => snapshotWhere(bird, (s) => s.crew.length === MIN_PLAYERS)));
  birds[known.findIndex((s) => s.you === s.host)]!.send(JSON.stringify({ type: "start" }));
  const before = await snapshotWhere(birds[1]!, (s) => s.phase === "dealing");

  birds[1]!.terminate();
  const again = join("RELOAD", secrets.get(birds[1]!));
  const after = await snapshotWhere(again, () => true);
  const { you, role, jobs, crew } = before;
  assert.deepEqual({ you: after.you, role: after.role, jobs: after.jobs, crew: after.crew }, { you, role, jobs, crew });
});

test("the newest connection gets the bird, and the old one hears why", async () => {
  const old = join("TWICE");
  const { you } = await snapshotWhere(old, () => true);
  const closed = once(old, "close");
  const again = join("TWICE", secrets.get(old));
  assert.equal((await snapshotWhere(again, () => true)).you, you);
  assert.equal((await closed)[0], CLOSE.movedAway);
  // Closing the old one must not send the bird away again.
  const later = await snapshotWhere(again, (s) => s.tick > 5);
  assert.equal(later.players.length, 1);
});

test("a wrong secret is worth nothing", async () => {
  const birds = Array.from({ length: MIN_PLAYERS }, () => join("GUESS"));
  const known = await Promise.all(birds.map((bird) => snapshotWhere(bird, (s) => s.crew.length === MIN_PLAYERS)));
  birds[known.findIndex((s) => s.you === s.host)]!.send(JSON.stringify({ type: "start" }));
  await snapshotWhere(birds[1]!, (s) => s.phase === "dealing");

  // A public id, a small change to a real secret, and a real one from another room.
  const other = join("OTHER");
  await snapshotWhere(other, () => true);
  const real = secrets.get(birds[1]!)!;
  for (const seat of [known[1]!.you, `${real.slice(0, -2)}AA`, `${real} `, "", secrets.get(other)!]) {
    const [code] = await once(join("GUESS", seat), "close");
    assert.equal(code, CLOSE.matchRunning, seat);
  }
});

test("nobody receives the secret of another seat", async () => {
  const birds = Array.from({ length: 4 }, () => join("SECRET"));
  const received = birds.map(() => "");
  birds.forEach((bird, i) => bird.on("message", (data) => (received[i] += String(data))));
  await Promise.all(birds.map((bird) => snapshotWhere(bird, (s) => s.crew.length === 4 && s.tick > 5)));
  for (const [i, text] of received.entries()) {
    const found = birds.filter((bird) => text.includes(secrets.get(bird)!));
    assert.deepEqual(found, [birds[i]]);
  }
});

test("a bad room code is refused", async () => {
  const [code] = await once(join("no"), "close");
  assert.equal(code, CLOSE.badRoom);
});
