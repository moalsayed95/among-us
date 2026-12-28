// Fill a room with practice birds, so one person can play a whole match:
//   npm run birds -- ROOMCODE 6
// They are ordinary players over ordinary connections. Start them before or after
// you open the page. They wait outside until a person is there to be the host.
import { WebSocket } from "ws";
import { type ClientMessage, type Hello, isRoomCode, MAX_PLAYERS, type ServerMessage } from "../shared/protocol.ts";
import { STEP_SECONDS } from "../shared/ticks.ts";
import { Brain } from "./brain.ts";

const room = (process.argv[2] ?? "").toUpperCase();
const count = Number(process.argv[3] ?? 6);
const port = process.env.PORT ?? 3000;
const RETRY_MS = 2000;

if (!isRoomCode(room) || !Number.isInteger(count) || count < 1 || count >= MAX_PLAYERS) {
  console.error(`Usage: npm run birds -- ROOMCODE [1 to ${MAX_PLAYERS - 1}]`);
  process.exit(1);
}

console.log(`${count} practice birds for http://localhost:${port}/?room=${room}. Press Ctrl+C to stop.`);
/** The ids of the birds that are in the room now. */
const ours = new Set<string>();
let joining = 0;
addBird();

function addBird(): void {
  const socket = new WebSocket(`ws://localhost:${port}/ws?room=${room}`);
  const brain = new Brain();
  let id = "";
  joining += 1;

  const send = (message: Hello | ClientMessage) => socket.send(JSON.stringify(message));
  socket.on("open", () => send({ type: "hello", seat: null }));
  const timer = setInterval(() => {
    if (socket.readyState !== WebSocket.OPEN) return;
    for (const message of brain.act()) send(message);
  }, STEP_SECONDS * 1000);

  socket.on("message", (data) => {
    brain.hear(JSON.parse(data.toString()) as ServerMessage);
    const { status } = brain;
    if (!status) return;
    if (!id) {
      id = status.you;
      ours.add(id);
      joining -= 1;
    }

    // Only a person should start a match, so a bird that would be the host leaves.
    // With no people left, all birds leave. They say so, because the room would
    // keep the seat of a bird that only disappears.
    const isAlone = status.crew.every((member) => ours.has(member.id));
    const isOver = status.phase === "lobby" || status.phase === "over";
    if (isAlone || (isOver && status.host === id)) send({ type: "leave" });
    else if (status.phase === "lobby" && ours.size + joining < count) addBird();
  });
  socket.on("error", () => {}); // "close" follows
  socket.on("close", () => {
    clearInterval(timer);
    if (id) ours.delete(id);
    else joining -= 1;
    // The last bird out keeps looking whether someone has come.
    if (ours.size + joining === 0) setTimeout(addBird, RETRY_MS);
  });
}
