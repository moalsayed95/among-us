// The browser side: send which keys are held, draw what the server says.
import { type ClientMessage, isRoomCode, type Snapshot } from "../shared/protocol.ts";
import { draw } from "./draw.ts";
import { watchKeyboard } from "./keyboard.ts";

const canvas = document.querySelector<HTMLCanvasElement>("#game")!;
const status = document.querySelector<HTMLElement>("#status")!;
const invite = document.querySelector<HTMLButtonElement>("#invite")!;

const room = roomFromAddress();
const scheme = location.protocol === "https:" ? "wss" : "ws";
const socket = new WebSocket(`${scheme}://${location.host}/ws?room=${room}`);

let latest: Snapshot | null = null;

socket.addEventListener("open", () => {
  watchKeyboard((keys) => {
    const message: ClientMessage = { type: "input", keys };
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  });
});

// Draw exactly what arrives, 20 times a second. It looks a little jerky, and
// your own bird answers late. Chapter 3 fixes both.
socket.addEventListener("message", (event) => {
  latest = JSON.parse(event.data) as Snapshot;
  const count = latest.players.length;
  setStatus(`Room ${room}, ${count} ${count === 1 ? "bird" : "birds"} on the island`);
  draw(canvas, latest);
});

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
