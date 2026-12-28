// How many full rooms can one server process carry? `npm run load` keeps adding
// rooms of ten birds, all in a match and all walking, until the server falls behind.
// With `npm run load -- 3` they sail through the harbour to three servers. With
// `npm run load -- 3 direct` they connect straight to those servers.
//
// The players run in processes of their own. Otherwise they would take time away
// from the server, and we would measure our measuring.
import { type ChildProcess, fork } from "node:child_process";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { cpus } from "node:os";
import { WebSocket } from "ws";
import { createHarbour } from "../server/harbour.ts";
import { createGameServer } from "../server/server.ts";
import { MAX_PLAYERS, type ServerMessage } from "../shared/protocol.ts";
import { STEP_SECONDS } from "../shared/ticks.ts";

const TICK_MS = STEP_SECONDS * 1000;
/** An overloaded server does not break. Its ticks come late, and the night goes slower. */
const SLOWEST = 0.98;
const LEVELS = [50, 75, 100, 150, 200, 300, 400, 600, 800, 1000];
const DEALING_MS = 6500; // joining, and then five seconds of reading your role
const MEASURE_MS = 5000;
const PLAYER_PROCESSES = Math.max(2, Math.floor(cpus().length / 3));

type FromServer = { cpu: number; memory: number };
/** Where to connect: the front, or the servers behind it. */
type Ports = { front: number; docks: number[] };
/** `gaps` are the times between two snapshots, in milliseconds. */
type FromPlayers = { gaps: number[]; bytes: number; cpu: number };

if (process.argv[2] === "server") await runServer(Number(process.argv[3]));
else if (process.argv[2] === "players") runPlayers();
else await measure(Number(process.argv[2] ?? 1), process.argv[3] === "direct");

async function measure(servers: number, isDirect: boolean): Promise<void> {
  const server = child("server", String(servers));
  const [ports] = (await once(server, "message")) as [Ports];
  const targets = isDirect && servers > 1 ? ports.docks : [ports.front];
  const players = Array.from({ length: PLAYER_PROCESSES }, () => child("players"));
  console.log(`${cpus()[0]?.model.trim()}, Node ${process.version}. ${servers === 1 ? "One server" : isDirect ? `${servers} servers, without the harbour in between` : `${servers} servers behind a harbour`}.\n`);
  if (servers > 1) console.log("Processor and memory are those of the harbour alone.\n");
  console.log("rooms  players  processor  memory   to each player  99% of gaps under  game speed");

  let rooms = 0;
  for (const level of LEVELS) {
    for (; rooms < level; rooms++) players[rooms % players.length]!.send({ url: `ws://localhost:${targets[rooms % targets.length]}/ws?room=L${1000 + rooms}` });
    await pause(DEALING_MS);
    await Promise.all([server, ...players].map((one) => ask(one, "start")));
    await pause(MEASURE_MS);
    const { cpu, memory } = (await ask(server, "stop")) as FromServer;
    const seen = (await Promise.all(players.map((one) => ask(one, "stop")))) as FromPlayers[];

    const busiest = Math.max(...seen.map((one) => one.cpu));
    const gaps = seen.flatMap((one) => one.gaps).sort((a, b) => a - b);
    const gap = gaps[Math.floor(gaps.length * 0.99)] ?? Infinity;
    const speed = gaps.length / (level * MAX_PLAYERS) / (MEASURE_MS / TICK_MS);
    const kilobytes = seen.reduce((sum, one) => sum + one.bytes, 0) / 1000 / (MEASURE_MS / 1000) / (level * MAX_PLAYERS);
    console.log(
      [
        String(level).padStart(5),
        String(level * MAX_PLAYERS).padStart(8),
        `${Math.round(cpu * 100)}%`.padStart(10),
        `${Math.round(memory)} MB`.padStart(9),
        `${kilobytes.toFixed(1)} KB/s`.padStart(15),
        `${Math.round(gap)} ms`.padStart(18),
        `${(speed * 100).toFixed(1)}%`.padStart(11),
        speed < SLOWEST ? " too slow" : "",
        busiest > 0.9 ? ` (our players are at ${Math.round(busiest * 100)}%, so this may be their fault)` : "",
      ].join(" "),
    );
    if (speed < SLOWEST) break;
  }
  for (const one of [server, ...players]) one.kill();
}

function child(...args: string[]): ChildProcess {
  return fork(import.meta.filename, args);
}

async function ask(one: ChildProcess, question: "start" | "stop"): Promise<unknown> {
  one.send(question);
  const [answer] = await once(one, "message");
  return answer;
}

function pause(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runServer(servers: number): Promise<void> {
  process.env.MAX_ROOMS = "Infinity"; // we want to see it struggle
  const harbour = servers > 1 ? createHarbour(servers) : null;
  await harbour?.ready();
  const server = (harbour?.server ?? createGameServer(Infinity)).listen(0, () => {
    const front = (server.address() as AddressInfo).port;
    process.send!({ front, docks: harbour?.docks.map(({ port }) => port!) ?? [] } satisfies Ports);
  });
  let cpu = process.cpuUsage();
  let since = performance.now();
  process.on("message", (question) => {
    const { user, system } = process.cpuUsage(cpu);
    const share = (user + system) / 1000 / (performance.now() - since);
    if (question === "start") {
      cpu = process.cpuUsage();
      since = performance.now();
    }
    process.send!({ cpu: share, memory: process.memoryUsage().rss / 1e6 } satisfies FromServer);
  });
}

/** Birds that only walk. They need so little that they never slow themselves down. */
function runPlayers(): void {
  let isMeasuring = false;
  let seen: FromPlayers = { gaps: [], bytes: 0, cpu: 0 };
  let cpu = process.cpuUsage();
  let since = performance.now();
  process.on("message", (question: "start" | "stop" | { url: string }) => {
    if (typeof question === "object") {
      for (let i = 0; i < MAX_PLAYERS; i++) addWalker(question.url);
      return;
    }
    const { user, system } = process.cpuUsage(cpu);
    seen.cpu = (user + system) / 1000 / (performance.now() - since);
    process.send!(seen);
    cpu = process.cpuUsage();
    since = performance.now();
    isMeasuring = question === "start";
    seen = { gaps: [], bytes: 0, cpu: 0 };
  });

  function addWalker(url: string): void {
    const socket = new WebSocket(url);
    let isPlaying = false;
    let last = 0;
    let number = 0;
    let keys = { up: false, down: false, left: false, right: false };

    socket.on("open", () => socket.send('{"type":"hello","seat":null}'));
    socket.on("message", (data: Buffer) => {
      const now = performance.now();
      if (isMeasuring) seen.bytes += data.length;
      if (data.length > 20 && data.toString("latin1", 0, 20).includes("snapshot")) {
        if (isMeasuring && last > 0) seen.gaps.push(now - last);
        last = now;
      } else if (!isPlaying) {
        const message = JSON.parse(data.toString()) as ServerMessage;
        if (message.type !== "status") return;
        isPlaying = message.phase !== "lobby";
        if (!isPlaying && message.host === message.you && message.crew.length === MAX_PLAYERS) {
          socket.send('{"type":"start"}');
        }
      }
    });
    const walking = setInterval(() => {
      if (!isPlaying || socket.readyState !== WebSocket.OPEN) return;
      if (number % 30 === 0) {
        const [up, left] = [Math.random() < 0.5, Math.random() < 0.5];
        keys = { up, down: !up, left, right: !left };
      }
      socket.send(JSON.stringify({ type: "input", number: ++number, keys }));
    }, TICK_MS);
    socket.on("close", () => clearInterval(walking));
    socket.on("error", () => {});
  }
}
