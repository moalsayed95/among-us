// The normal page, played by a practice bird instead of a person. Only
// `npm run watch` hands this out: it is not part of the game that players get.
// The bird knows what this browser was sent and nothing more.
import { Brain } from "../scripts/brain.ts";
import { BIRDS, CLOSE, type Keys, type ServerMessage, type Status } from "../shared/protocol.ts";
import { STEP_SECONDS } from "../shared/ticks.ts";

const CODES: Record<keyof Keys, string> = { up: "KeyW", down: "KeyS", left: "KeyA", right: "KeyD" };
const BIRDS_IN_ROOM = 8;
const LOBBY_MS = 7000; // long enough to look at the jetty

const brain = new Brain();
const held = new Set<string>();
let socket: WebSocket | undefined;

// The page opens its own connection. Listen in on it, and use it to answer.
const RealSocket = window.WebSocket;
window.WebSocket = class extends RealSocket {
  constructor(url: string | URL) {
    super(url);
    socket = this;
    this.addEventListener("message", (event) => {
      const before = brain.status;
      const message = JSON.parse(event.data) as ServerMessage;
      brain.hear(message);
      if (message.type === "status") tell(before, message);
    });
    // After a reload, the old match may need a moment to end. Knock again.
    this.addEventListener("close", ({ code }) => {
      if (code === CLOSE.matchRunning) setTimeout(() => location.reload(), 1000);
    });
  }
};
// A reload is meant to bring another match, so give up the seat in this one.
window.addEventListener("pagehide", () => {
  if (socket?.readyState === RealSocket.OPEN) socket.send(JSON.stringify({ type: "leave" }));
});
await import("./main.ts");

setInterval(() => {
  if (socket?.readyState !== RealSocket.OPEN || !brain.status) return;
  const codes = new Set<string>();
  // In the lobby it stays on the jetty with the others.
  const wishes = brain.status.phase === "lobby" ? [] : brain.act();
  for (const wish of wishes) {
    if (wish.type !== "input") socket.send(JSON.stringify(wish));
    else for (const key of Object.keys(CODES) as (keyof Keys)[]) if (wish.keys[key]) codes.add(CODES[key]);
  }
  // Walk by pressing real keys, so that this page moves its bird as smoothly as for a person.
  for (const code of held) if (!codes.has(code)) press("keyup", code);
  // Pressing again is harmless, and needed after a click outside the window lets go of all keys.
  for (const code of codes) press("keydown", code);
}, STEP_SECONDS * 1000);

setInterval(() => {
  const start = document.querySelector<HTMLButtonElement>("#start")!;
  const isFull = (brain.status?.crew.length ?? 0) >= BIRDS_IN_ROOM;
  if (brain.status?.phase === "lobby" && isFull && !start.hidden && !start.disabled) start.click();
}, LOBBY_MS);

function press(type: "keydown" | "keyup", code: string): void {
  if (type === "keydown") held.add(code);
  else held.delete(code);
  window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
}

/** Write what this bird notices in the terminal of `npm run watch`. */
function tell(before: Status | null, now: Status): void {
  const name = (id: string) => BIRDS[now.crew.find((member) => member.id === id)?.bird ?? -1] ?? "Somebody";
  const news: string[] = [];
  if (before?.phase !== now.phase) news.push(`Phase: ${now.phase}`);
  if (now.role && before?.role !== now.role) news.push(`This window plays the ${name(now.you)}, a ${now.role}`);
  if (before?.alive && !now.alive) news.push(`The ${name(now.you)} is out and plays on as an Echo`);
  if (now.emergency && !before?.emergency) {
    news.push(now.emergency.kind === "oil" ? "Emergency: water in the oil" : "Emergency: false lights on the rocks");
  }
  if (before?.emergency && !now.emergency) news.push("The emergency is over");
  if (now.meeting && !before?.meeting) news.push(`The ${name(now.meeting.caller)} calls a meeting`);
  if (now.meeting?.verdict && !before?.meeting?.verdict) {
    const { rowed } = now.meeting.verdict;
    news.push(rowed ? `Voted off: the ${name(rowed)}` : "Nobody is voted off");
  }
  if (now.outcome && !before?.outcome) {
    const { winner, reason, wreckers } = now.outcome;
    news.push(`The ${winner}s win (${reason}). The Wreckers were: ${wreckers.map(name).join(", ")}`);
  }
  if (news.length > 0) void fetch("/news", { method: "POST", body: news.join("\n") });
}
