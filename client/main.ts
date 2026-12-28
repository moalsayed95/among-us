// The browser side: send which keys are held, draw what the server says.
import { type ClientMessage, isRoomCode, type Keys, type Snapshot } from "../shared/protocol.ts";
import { draw } from "./draw.ts";
import { watchKeyboard } from "./keyboard.ts";
import { delay } from "./lab.ts";
import { delayed } from "./network.ts";
import { OwnBird } from "./predict.ts";

const canvas = document.querySelector<HTMLCanvasElement>("#game")!;
const status = document.querySelector<HTMLElement>("#status")!;
const invite = document.querySelector<HTMLButtonElement>("#invite")!;

const room = roomFromAddress();
const scheme = location.protocol === "https:" ? "wss" : "ws";
const socket = new WebSocket(`${scheme}://${location.host}/ws?room=${room}`);

let latest: Snapshot | null = null;
let keys: Keys = { up: false, down: false, left: false, right: false };
const ownBird = new OwnBird();

// Both directions go through the lab's delay, which is zero in a normal game.
const send = delayed(delay, (message: ClientMessage) => {
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
});
const receive = delayed(delay, showSnapshot);

watchKeyboard((held) => (keys = held));

let lastFrame = performance.now();
function frame(now: number): void {
  const seconds = Math.max(0, now - lastFrame) / 1000;
  lastFrame = now;
  if (latest && socket.readyState === WebSocket.OPEN) {
    for (const step of ownBird.advance(seconds, keys)) send({ type: "input", ...step });
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

socket.addEventListener("message", (event) => receive(JSON.parse(event.data) as Snapshot));

// Draw exactly what arrives, 20 times a second. It looks a little jerky, and
// your own bird answers late. Chapter 3 fixes both.
function showSnapshot(snapshot: Snapshot): void {
  latest = snapshot;
  const count = latest.players.length;
  setStatus(`Room ${room}, ${count} ${count === 1 ? "bird" : "birds"} on the island`);
  draw(canvas, latest);
}

socket.addEventListener("close", (event) => {
  setStatus(`${event.reason || "Connection lost"}. Reload the page to try again.`);
});

window.addEventListener("resize", () => {
  if (latest) draw(canvas, latest);
});

invite.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    invite.textContent = "Link copied";
    setTimeout(() => (invite.textContent = "Copy invite link"), 2000);
  } catch {
    // The clipboard needs https or localhost. Show the link to copy by hand.
    window.prompt("Send this link to a friend:", location.href);
  }
});

function setStatus(text: string): void {
  if (status.textContent !== text) status.textContent = text;
}

/** The room code is part of the link. Without one, make a new room. */
function roomFromAddress(): string {
  const url = new URL(location.href);
  const existing = (url.searchParams.get("room") ?? "").toUpperCase();
  if (isRoomCode(existing)) return existing;

  const letters = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no I, L, O, 0 or 1
  const random = crypto.getRandomValues(new Uint8Array(5));
  const code = Array.from(random, (byte) => letters[byte % letters.length]).join("");
  url.searchParams.set("room", code);
  history.replaceState(null, "", url);
  return code;
}
