// One HTTP server that hands out the page and accepts WebSockets on the same port.
import { readFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import { WebSocketServer } from "ws";
import { CLOSE, isRoomCode, parseHello } from "../shared/protocol.ts";
import { Room } from "./room.ts";

// `npm run load` counted 100 full rooms before one process fell behind, on a slow
// machine. A server that is full says so. One that is overloaded spoils every match
// it has, so stop well before that.
const MAX_ROOMS = Number(process.env.MAX_ROOMS ?? 60);
const HEARTBEAT_MS = 15_000;
/** Whoever connects and says nothing only takes up space. */
const HELLO_MS = 5000;

// A fixed list. We never turn a URL into a file path, so nobody can ask for
// a file that is not on it.
const FILES: Record<string, { file: URL; type: string }> = {
  "/": { file: new URL("../client/index.html", import.meta.url), type: "text/html" },
  "/client.js": { file: new URL("../dist/client.js", import.meta.url), type: "text/javascript" },
  "/style.css": { file: new URL("../client/style.css", import.meta.url), type: "text/css" },
  "/fonts/bagel-fat-one.woff2": { file: new URL("../client/fonts/bagel-fat-one.woff2", import.meta.url), type: "font/woff2" },
  "/fonts/figtree.woff2": { file: new URL("../client/fonts/figtree.woff2", import.meta.url), type: "font/woff2" },
};

export function createGameServer(maxRooms = MAX_ROOMS): Server {
  const rooms = new Map<string, Room>();

  const http = createServer(async (request, response) => {
    const { pathname } = new URL(request.url ?? "/", "http://localhost");
    if (pathname === "/health") {
      response.end("ok");
      return;
    }

    const entry = FILES[pathname];
    if (!entry) {
      response.writeHead(404).end("Not found");
      return;
    }
    try {
      const body = await readFile(entry.file);
      response.writeHead(200, {
        "content-type": entry.type.startsWith("text/") ? `${entry.type}; charset=utf-8` : entry.type,
        "cache-control": "no-cache",
      });
      response.end(body);
    } catch {
      response.writeHead(500).end("File missing. Did you run `npm run build`?");
    }
  });

  // Our largest real message is a line of text of 140 letters, so refuse anything big.
  const sockets = new WebSocketServer({ server: http, path: "/ws", maxPayload: 1024 });

  sockets.on("connection", (socket, request) => {
    socket.on("error", () => socket.terminate());

    const url = new URL(request.url ?? "/", "http://localhost");
    const code = url.searchParams.get("room") ?? "";
    if (!isRoomCode(code)) {
      socket.close(CLOSE.badRoom, "That is not a room code");
      return;
    }

    const patience = setTimeout(() => socket.close(CLOSE.noHello, "Nobody said hello"), HELLO_MS);
    socket.once("close", () => clearTimeout(patience));
    socket.once("message", (data) => {
      clearTimeout(patience);
      const hello = parseHello(data.toString());
      if (!hello) {
        socket.close(CLOSE.noHello, "Nobody said hello");
        return;
      }

      let room = rooms.get(code);
      if (!room) {
        if (rooms.size >= maxRooms) {
          socket.close(CLOSE.serverFull, "The server is full");
          return;
        }
        room = new Room(() => rooms.delete(code));
        rooms.set(code, room);
      }
      room.join(socket, hello.seat);
    });
  });

  // A laptop that goes to sleep never says goodbye. Ping everyone, and drop
  // whoever has not answered by the next round.
  const answered = new WeakSet<object>();
  sockets.on("connection", (socket) => {
    answered.add(socket);
    socket.on("pong", () => answered.add(socket));
  });
  const heartbeat = setInterval(() => {
    for (const socket of sockets.clients) {
      if (!answered.delete(socket)) socket.terminate();
      else socket.ping();
    }
  }, HEARTBEAT_MS);
  http.on("close", () => {
    clearInterval(heartbeat);
    // A room keeps its seats for a while, even when everybody is away.
    for (const room of rooms.values()) room.stop();
  });

  return http;
}
