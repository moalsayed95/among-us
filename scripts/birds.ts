// Fill a room with birds that wander around, so one person can try a match:
//   npm run birds -- ROOMCODE 3
// They are ordinary players. They use the same messages as a browser.
import { WebSocket } from "ws";
import { isRoomCode, type Keys, MAX_PLAYERS, type ServerMessage, type Phase } from "../shared/protocol.ts";
import { STEP_SECONDS } from "../shared/world.ts";

const room = (process.argv[2] ?? "").toUpperCase();
const count = Number(process.argv[3] ?? 3);
const port = process.env.PORT ?? 3000;

if (!isRoomCode(room) || !Number.isInteger(count) || count < 1 || count >= MAX_PLAYERS) {
  console.error(`Usage: npm run birds -- ROOMCODE [1 to ${MAX_PLAYERS - 1}]`);
  process.exit(1);
}

for (let i = 0; i < count; i++) addBird();
console.log(`${count} birds are joining room ${room} on port ${port}. Press Ctrl+C to remove them.`);

function addBird(): void {
  const socket = new WebSocket(`ws://localhost:${port}/ws?room=${room}`);
  let phase: Phase = "lobby";
  let number = 0;
  let stepsLeft = 0;
  let keys: Keys | null = null;

  const timer = setInterval(() => {
    if (socket.readyState !== WebSocket.OPEN || phase === "dealing") return;
    if (stepsLeft-- <= 0) {
      stepsLeft = 10 + Math.random() * 30;
      keys = Math.random() < 0.4 ? null : randomKeys(); // now and then, stand still
    }
    if (keys) socket.send(JSON.stringify({ type: "input", number: ++number, keys }));
  }, STEP_SECONDS * 1000);

  socket.on("message", (data) => {
    const message = JSON.parse(data.toString()) as ServerMessage;
    if (message.type === "status") phase = message.phase;
  });
  socket.on("error", (error) => console.error(`Could not connect: ${error.message}`));
  socket.on("close", (_, reason) => {
    clearInterval(timer);
    console.log(`A bird left. ${reason}`);
  });
}

function randomKeys(): Keys {
  const across = Math.floor(Math.random() * 3);
  const along = Math.floor(Math.random() * 3);
  return { left: across === 0, right: across === 1, up: along === 0, down: along === 1 };
}
