// The lobby: who is here, the room code, and the buttons only the host has.
// It has two views. On the jetty the birds stand in a row. As soon as you walk,
// the picture makes room for the island, and only a small bar stays.
import { BIRDS, MAX_PLAYERS, MIN_PLAYERS, type Status, wreckersFor } from "../shared/protocol.ts";
import { flag } from "./art/flags.ts";
import { drawJetty, type Standing } from "./art/jetty.ts";
import { setText } from "./text.ts";

const lobby = document.querySelector<HTMLElement>("#lobby")!;
const canvas = document.querySelector<HTMLCanvasElement>("#jetty")!;
const hoist = document.querySelector<HTMLElement>("#hoist")!;
const places = document.querySelector<HTMLElement>("#places")!;
const text = document.querySelector<HTMLElement>("#lobby-text")!;
const start = document.querySelector<HTMLButtonElement>("#start")!;
const invite = document.querySelector<HTMLButtonElement>("#invite")!;
const end = document.querySelector<HTMLButtonElement>("#end")!;
const again = document.querySelector<HTMLButtonElement>("#again")!;
const walk = document.querySelector<HTMLButtonElement>("#walk")!;
const back = document.querySelector<HTMLButtonElement>("#back")!;

const calm = matchMedia("(prefers-reduced-motion: reduce)");
const slots = Array.from({ length: MAX_PLAYERS }, () => {
  const place = document.createElement("li");
  place.append(document.createElement("b"), document.createElement("small"));
  return place;
});
places.append(...slots);

let crew: { id: string; bird: number; landed: number }[] = [];
let light = 0;
let lastTime = 0;

/** Calls `onPress` with what the host wants. "end" leads back to the lobby. */
export function onHostButton(onPress: (type: "start" | "end") => void): void {
  for (const [button, type] of [[start, "start"], [end, "end"], [again, "end"]] as const) {
    button.addEventListener("click", () => {
      onPress(type);
      button.blur();
    });
  }
}

/** The jetty covers the island, so there is no need to draw both. */
export function isOnJetty(): boolean {
  return !lobby.hidden && lobby.dataset.view === "jetty";
}

export function showIsland(on: boolean): void {
  lobby.dataset.view = document.body.dataset.view = on ? "island" : "jetty";
}
showIsland(false);
walk.addEventListener("click", () => {
  showIsland(true);
  walk.blur();
});
back.addEventListener("click", () => {
  showIsland(false);
  back.blur();
});

/** Each letter gets its signal flag. The letter itself stays the thing to read. */
export function showCode(code: string): void {
  hoist.setAttribute("aria-label", code.split("").join(" "));
  hoist.setAttribute("role", "img");
  hoist.replaceChildren(
    ...Array.from(code, (letter, i) => {
      const item = document.createElement("span");
      // Safe as HTML: a room code is only letters and digits, and flag() ignores the rest.
      item.innerHTML = flag(letter, `flag-${i}`);
      item.style.setProperty("--i", String(i));
      const name = document.createElement("b");
      name.textContent = letter;
      item.append(name);
      return item;
    }),
  );
}

export function showLobby(status: Status): void {
  const inLobby = status.phase === "lobby";
  const isHost = status.host === status.you;
  if (!inLobby) showIsland(false); // the next lobby begins on the jetty again
  lobby.hidden = !inLobby;
  document.body.dataset.phase = status.phase;
  end.hidden = !isHost || inLobby || status.phase === "over";
  again.hidden = !isHost;
  if (!inLobby) return;

  const count = status.crew.length;
  const missing = Math.max(0, MIN_PLAYERS - count);
  const host = BIRDS[status.crew.find((member) => member.id === status.host)?.bird ?? 0];

  // Hiding a button is only polite. The server checks who sent the message.
  start.hidden = !isHost;
  start.disabled = missing > 0;
  // One button stands out, and it is the one that helps right now.
  start.classList.toggle("main", missing === 0);
  invite.classList.toggle("main", missing > 0 || !isHost);

  const wreckers = wreckersFor(count) === 1 ? "1 of you becomes a Wrecker" : "2 of you become Wreckers";
  if (missing > 0) setText(text, `${missing} more ${missing === 1 ? "bird" : "birds"} and the match can start.`);
  else if (isHost) setText(text, `Ready when you are. ${wreckers}.`);
  else setText(text, `The ${host} starts the match. ${wreckers}.`);

  const now = performance.now() / 1000;
  crew = status.crew.map(({ id, bird }) => crew.find((known) => known.id === id) ?? { id, bird, landed: now });
  slots.forEach((slot, i) => {
    const member = status.crew[i];
    const notes = member ? [member.id === status.you && "You", member.id === status.host && "Host"] : [];
    slot.className = !member ? "free" : member.id === status.you ? "you" : "";
    setText(slot.children[0]!, member ? BIRDS[member.bird]! : "Free");
    setText(slot.children[1]!, notes.filter(Boolean).join(", "));
  });
}

/** Paint the jetty. The names are part of the page, and the birds stand above them. */
export function drawLobby(): void {
  const { width, height } = canvas.getBoundingClientRect();
  if (width === 0 || height === 0) return;
  const now = performance.now() / 1000;
  const seconds = Math.min(0.1, now - lastTime);
  lastTime = now;
  // The more birds, the brighter the lamp, until there are enough to start.
  const goal = 0.25 + 0.75 * Math.min(1, crew.length / MIN_PLAYERS);
  light += (goal - light) * (calm.matches ? 1 : 1 - Math.exp(-4 * seconds));

  const boxes = slots.map((slot) => slot.getBoundingClientRect());
  const column = boxes[0]!.width;
  const size = Math.min(1.8, column / 76, height / 500);
  const front = boxes[0]!.top;
  const standing: Standing[] = boxes.map((box, i) => {
    const member = crew[i];
    return {
      bird: member ? member.bird : null,
      x: box.left + box.width / 2,
      y: box.top - 20 * size,
      since: member && !calm.matches ? now - member.landed : 10,
    };
  });
  drawJetty(canvas, {
    width,
    height,
    deck: front - 40 * size,
    front,
    size,
    places: standing,
    light,
    time: calm.matches ? 1 : now,
  });
}
