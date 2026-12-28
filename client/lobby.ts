// The lobby: who is here, the room code, and the buttons only the host has.
// It has two views. On the jetty the birds stand in a row. As soon as you walk,
// the picture makes room for the island, and only a small bar stays.
import { BIRDS, MAX_PLAYERS, MIN_PLAYERS, type Status, wreckersFor } from "../shared/protocol.ts";
import { flag } from "./art/flags.ts";
import { JettyRow } from "./row.ts";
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

const row = new JettyRow(canvas, places);
row.show([], MAX_PLAYERS, () => ({ note: "", className: "" }));
let count = 0;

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

  count = status.crew.length;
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

  row.show(status.crew, MAX_PLAYERS, ({ id, away }) => {
    const notes = [id === status.you && "You", id === status.host && "Host", away && "Away"];
    return { note: notes.filter(Boolean).join(", "), className: id === status.you ? "you" : "" };
  });
}

/** The more birds, the brighter the lamp, until there are enough to start. */
export function drawLobby(): void {
  row.draw(0.25 + 0.75 * Math.min(1, count / MIN_PLAYERS));
}
