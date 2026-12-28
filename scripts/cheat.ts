// Play one real match against a cheat: `npm run cheat`. It takes about 10 seconds.
//
// The cheat has thrown away our page and talks to the server directly. It keeps
// every byte it receives, and it sends whatever it likes. Can it find a Wrecker?
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { WebSocket } from "ws";
import { createGameServer } from "../server/server.ts";
import { isLit, lightReach } from "../shared/light.ts";
import type { Point } from "../shared/map.ts";
import { BIRDS, CLOSE, type ServerMessage, type Snapshot, type Status } from "../shared/protocol.ts";
import { STEP_SECONDS } from "../shared/world.ts";

const PLAYERS = 8;
/** The latest status and snapshot in one: everything this client knows. */
type Known = Omit<Status, "type"> & Omit<Snapshot, "type">;
type Client = {
  socket: WebSocket;
  messages: string[];
  latest: Known;
  /** Every snapshot, with the phase it came in. */
  snapshots: (Snapshot & { phase: string })[];
};

const server = createGameServer().listen(0);
await once(server, "listening");
const address = `ws://localhost:${(server.address() as AddressInfo).port}/ws?room=CHEAT`;

const clients: Client[] = [];
for (let i = 0; i < PLAYERS; i++) clients.push(await join());
const host = clients[0]!;
host.socket.send('{"type":"start"}');
await until(() => clients.every((client) => client.latest.phase === "dealing"));

// Any Keeper can be the cheat, as long as it is not the host. We, the audience,
// may look at the other players' own messages to see the truth.
const cheat = clients.find((client) => client !== host && client.latest.role === "keeper")!;
const name = (client: Client) =>
  BIRDS[client.latest.players.find((player) => player.id === client.latest.you)!.bird];
const wreckers = clients.filter((client) => client.latest.role === "wrecker").map(name);

console.log(`${PLAYERS} birds are playing. The cheat is the ${name(cheat)}, a Keeper.`);
console.log(`Only we can see this: the Wreckers are the ${wreckers.join(" and the ")}.\n`);

let failed = false;
function result(attempt: string, stopped: boolean, detail: string): void {
  failed ||= !stopped;
  console.log(`${stopped ? "Stopped " : "WORKED! "} ${attempt}\n          ${detail}`);
}

await until(() => cheat.latest.phase === "roaming");
await spreadOut(3);

// 1. Send messages that claim something.
const before = { ...cheat.latest };
const keys = { up: false, down: false, left: false, right: false };
for (const message of [
  { type: "input", number: 1_000, keys, role: "wrecker" },
  { type: "role", role: "wrecker" },
  { type: "start", role: "wrecker" },
  { type: "reveal", player: before.players[0]!.id },
  { type: "end" }, // only the host may do this
]) {
  cheat.socket.send(JSON.stringify(message));
}
await until(() => cheat.latest.tick > before.tick + 5);
result(
  "Claim to be a Wrecker, ask for a role, end the match",
  cheat.latest.role === "keeper" && cheat.latest.phase === "roaming",
  `The server still says: ${cheat.latest.role}, ${cheat.latest.phase}.`,
);

// 2. Play moves that are not theirs to make, or not from here.
cheat.socket.send(JSON.stringify({ type: "work", on: true })); // no job within reach
for (const message of [
  { type: "strike" }, // a Keeper
  { type: "sabotage", kind: "ship" }, // a Keeper
  { type: "report" }, // no lantern
  { type: "ring" }, // the bell still rests
  { type: "vote", for: before.players[0]!.id }, // no meeting
  { type: "done", job: before.jobs[0]!.id }, // there is no such message
]) {
  cheat.socket.send(JSON.stringify(message));
}
const { tick } = cheat.latest;
await until(() => cheat.latest.tick > tick + 5);
result(
  "Strike, light a false fire, ring the bell, vote, finish a job from here",
  cheat.latest.phase === "roaming" &&
    cheat.latest.emergency === null &&
    host.latest.crew.length === PLAYERS &&
    cheat.latest.jobs.every((job) => job.step === 0),
  "No fire burns, no meeting began, and no job is done.",
);

// 3. Come in again through another tab, to watch or to get a second role.
const late = open();
const [code] = await once(late, "close");
result("Join again in a second tab", code === CLOSE.matchRunning, "The match has started, so the door is closed.");

// 4. Come back as somebody else. Ids are public, so try them all, and a few guesses.
const guesses = [...cheat.latest.crew.map(({ id }) => id), "", "wrecker", "A".repeat(22)];
let taken = 0;
for (const guess of guesses) {
  const [code] = await once(open(guess), "close");
  if (code !== CLOSE.matchRunning) taken += 1;
}
result(
  "Come back with the id of another bird, or with a guess",
  taken === 0,
  `${guesses.length} tries. A seat only opens with its own secret, and that was sent to one browser.`,
);

// 5. Switch off the dark. It is only paint, so a cheat can. Then look for birds
// that our page would not have shown.
let sent = 0;
let beyond = 0;
for (const { phase, players } of cheat.snapshots) {
  const me = players.find((player) => player.id === cheat.latest.you)!;
  if (phase !== "roaming") continue;
  for (const player of players) {
    if (player === me) continue;
    sent += 1;
    if (!isInLight(me, player)) beyond += 1;
  }
}
const visible = cheat.latest.players.length - 1;
result(
  "Lift the dark and look at the whole island",
  beyond === 0,
  `Of ${sent} places it was sent, ${beyond} were outside its light. Right now it knows where ${visible} of the other ${PLAYERS - 1} birds are.`,
);

// 6. Search everything that arrived. We list every field we do not expect, so a
// leak is found even if it is not called "role".
const expected = {
  seat: "type secret".split(" "),
  snapshot: "type tick lastStep players".split(" "),
  said: "type from text".split(" "),
  talk: "type lines".split(" "),
  status: "type you phase phaseEndsAt host crew role fellowWreckers alive strikeReadyAt sabotageReadyAt emergency lanterns bellReadyAt meeting outcome jobs work lamp".split(" "),
  player: "id bird x y working".split(" "),
};
const leaks = new Map<string, string>();
const { you } = cheat.latest;
for (const text of cheat.messages) {
  const message = JSON.parse(text) as ServerMessage;
  const extra = Object.keys(message).filter((key) => !expected[message.type].includes(key));
  if (extra.length > 0) leaks.set("The message", extra.join(", "));
  if (message.type === "said" || message.type === "talk" || message.type === "seat") continue;
  if (message.type === "status") {
    if (message.outcome) leaks.set("outcome", "roles before the end");
    if (message.sabotageReadyAt !== null) leaks.set("sabotageReadyAt", "only Wreckers wait for that");
    if (message.fellowWreckers.length > 0) leaks.set("fellowWreckers", "not empty");
    continue;
  }
  for (const player of message.players) {
    const fields = Object.entries(player).filter(([key]) => !expected.player.includes(key));
    if (player.id === you || fields.length === 0) continue;
    const found = fields.map(([key, value]) => (key === "role" ? `role is ${value}` : key));
    leaks.set(BIRDS[player.bird]!, found.join(", "));
  }
}
const kilobytes = Math.round(cheat.messages.join("").length / 1000);
result(
  `Search all ${cheat.messages.length} messages, ${kilobytes} KB`,
  leaks.size === 0,
  leaks.size === 0
    ? "Every other bird is only an id, a bird and a place."
    : [...leaks].map(([where, what]) => `${where}: ${what}`).join("\n          "),
);

console.log(
  failed
    ? "\nThe secret is out. Look at server/view.ts."
    : `\nThe cheat can only guess: 2 of the other ${PLAYERS - 1} birds are Wreckers.`,
);
for (const { socket } of clients) socket.terminate();
server.close();
process.exitCode = failed ? 1 : 0;

/** Every connection begins with a hello. */
function open(seat: string | null = null): WebSocket {
  const socket = new WebSocket(address);
  socket.on("open", () => socket.send(JSON.stringify({ type: "hello", seat })));
  return socket;
}

async function join(): Promise<Client> {
  const socket = open();
  const messages: string[] = [];
  const client = { socket, messages, latest: {} as Known, snapshots: [] as Client["snapshots"] };
  socket.on("message", (data) => {
    messages.push(data.toString());
    const message = JSON.parse(data.toString()) as ServerMessage;
    Object.assign(client.latest, message);
    if (message.type === "snapshot") client.snapshots.push({ ...message, phase: client.latest.phase });
  });
  await until(() => client.latest.tick !== undefined);
  return client;
}

/** The light that our page would draw. A hair wider, because places are rounded for the trip. */
function isInLight(from: Point, to: Point): boolean {
  return isLit(from, to, lightReach("keeper", null) + 0.2);
}

/** Every bird walks off in a direction of its own. */
async function spreadOut(seconds: number): Promise<void> {
  for (let number = 1; number <= seconds / STEP_SECONDS; number++) {
    clients.forEach(({ socket }, i) => {
      const held = { up: i % 3 === 0, right: i % 4 < 2, down: i % 3 === 1, left: i % 4 > 1 };
      socket.send(JSON.stringify({ type: "input", number, keys: held }));
    });
    await new Promise((resolve) => setTimeout(resolve, STEP_SECONDS * 1000));
  }
}

async function until(done: () => boolean): Promise<void> {
  while (!done()) await new Promise((resolve) => setTimeout(resolve, 20));
}
