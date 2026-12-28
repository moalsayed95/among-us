// More than one server. The harbour is the one address that players know. Behind
// it are docks: ordinary game servers, each a process with rooms of its own.
//
// Neither the browser nor the game server knows about this file. That works
// because rooms never talk to each other, and one room never spans two docks.
import { type ChildProcess, fork } from "node:child_process";
import { createServer, type IncomingMessage, request, type Server } from "node:http";
import { connect } from "node:net";
import type { Duplex } from "node:stream";
import { isRoomCode } from "../shared/protocol.ts";
import { SEAT_SECONDS } from "../shared/seat.ts";

export type Dock = { name: string; process: ChildProcess; port: number | null };

/** Which dock has this room, and how many connections lead there. */
type Entry = { dock: Dock; lines: number; forget?: NodeJS.Timeout };

/** An empty room keeps its seats for a while, so remember it for longer than that. */
const REMEMBER_MS = (SEAT_SECONDS + 10) * 1000;

export function createHarbour(count: number, tell: (news: string) => void = () => {}) {
  const directory = new Map<string, Entry>();
  const docks: Dock[] = Array.from({ length: count }, (_, i) => open(`Dock ${i + 1}`));
  let isClosing = false;

  function open(name: string): Dock {
    const child = fork(new URL("./main.ts", import.meta.url), { env: { ...process.env, PORT: "0" }, stdio: "ignore" });
    const dock: Dock = { name, process: child, port: null };
    child.once("message", (port) => (dock.port = port as number));
    child.once("exit", () => {
      if (isClosing) return;
      // Its matches lived in its memory, so they are gone. The browsers come back by
      // themselves, and the directory finds a place for their rooms.
      const lost = [...directory].filter(([, entry]) => entry.dock === dock);
      for (const [code, { forget }] of lost) {
        clearTimeout(forget);
        directory.delete(code);
      }
      tell(`${name} is gone, and ${lost.length} rooms with it. Opening a new one.`);
      docks[docks.indexOf(dock)] = open(name);
    });
    return dock;
  }

  const roomsAt = (dock: Dock) => [...directory.values()].filter((entry) => entry.dock === dock).length;

  /** A known room stays where it is. A new one goes to the dock with the fewest. */
  function entryFor(code: string): Entry | null {
    const known = directory.get(code);
    if (known) return known;
    const [dock] = docks.filter(({ port }) => port !== null).sort((a, b) => roomsAt(a) - roomsAt(b));
    if (!dock) return null;
    const entry: Entry = { dock, lines: 0 };
    directory.set(code, entry);
    tell(`Room ${code} goes to ${dock.name}`);
    return entry;
  }

  // The page is the same everywhere, so any dock can hand it out.
  const server: Server = createServer((question, answer) => {
    const dock = docks.find(({ port }) => port !== null);
    if (!dock) return void answer.writeHead(503).end("The harbour is still opening");
    const { method, url, headers } = question;
    const inner = request({ port: dock.port, method, path: url, headers }, (reply) => {
      answer.writeHead(reply.statusCode!, reply.headers);
      reply.pipe(answer);
    });
    inner.on("error", () => answer.destroy());
    question.pipe(inner);
  });

  // A WebSocket begins as a web request. Read the room from it once, and from then
  // on only pass bytes along.
  server.on("upgrade", (question: IncomingMessage, outside: Duplex, first: Buffer) => {
    const code = new URL(question.url ?? "/", "http://localhost").searchParams.get("room") ?? "";
    const entry = isRoomCode(code) ? entryFor(code) : null;
    if (!entry) return void outside.destroy();

    clearTimeout(entry.forget);
    entry.lines += 1;
    const inside = connect(entry.dock.port!, "localhost", () => {
      const { method, url, rawHeaders } = question;
      let text = `${method} ${url} HTTP/1.1\r\n`;
      for (let i = 0; i < rawHeaders.length; i += 2) text += `${rawHeaders[i]}: ${rawHeaders[i + 1]}\r\n`;
      inside.write(`${text}\r\n`);
      inside.write(first);
      inside.pipe(outside).pipe(inside);
    });
    // Small messages should leave at once, and not wait for more to share a packet.
    inside.setNoDelay(true);
    inside.on("error", () => outside.destroy());
    outside.on("error", () => inside.destroy());
    inside.on("close", () => outside.destroy());
    outside.on("close", () => {
      inside.destroy();
      entry.lines -= 1;
      if (entry.lines > 0 || directory.get(code) !== entry) return;
      entry.forget = setTimeout(() => directory.delete(code), REMEMBER_MS);
    });
  });

  /** Close the docks first. That ends every connection that leads through here. */
  function close(): void {
    isClosing = true;
    for (const dock of docks) dock.process.kill();
    for (const { forget } of directory.values()) clearTimeout(forget);
    directory.clear();
    server.close();
    server.closeAllConnections();
  }

  return {
    server,
    docks,
    close,
    dockOf: (code: string): Dock | undefined => directory.get(code)?.dock,
    /** Resolves when every dock is open. */
    ready: async (): Promise<void> => {
      while (docks.some(({ port }) => port === null)) await new Promise((resolve) => setTimeout(resolve, 20));
    },
  };
}
