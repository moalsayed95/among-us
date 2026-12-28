// The lab: a panel for slowing the network down, to see and film the problem.
// Add ?lab to the link to open it. Without it, players get the normal game.
import { placeName } from "../shared/map.ts";
import { BIRDS, type PlayerView, type Snapshot, type Status } from "../shared/protocol.ts";
import type { Delay } from "./network.ts";

const panel = document.querySelector<HTMLElement>("#lab")!;
const isOpen = new URL(location.href).searchParams.has("lab");
panel.hidden = !isOpen;
const known = document.querySelector<HTMLElement>("#known")!;
known.hidden = !isOpen;

export const delay: Delay = { lag: 0, jitter: 0 };
/** What the lab can switch off, to compare before and after. */
export const use = { prediction: true, interpolation: true, ghost: false, dark: true };

if (isOpen) {
  slider("lag", (value) => (delay.lag = value));
  slider("jitter", (value) => (delay.jitter = value));
  checkbox("predict", (on) => (use.prediction = on));
  checkbox("interpolate", (on) => (use.interpolation = on));
  checkbox("ghost", (on) => (use.ghost = on));
  checkbox("dark", (on) => (use.dark = on));
}

export function onCheat(action: () => void): void {
  panel.querySelector("#cheat")!.addEventListener("click", action);
}

export function onCut(action: () => void): void {
  panel.querySelector("#cut")!.addEventListener("click", action);
}

export function showNumbers(unconfirmed: number, corrections: number): void {
  if (!isOpen) return;
  const text = `Steps on their way: ${unconfirmed}. Corrections: ${corrections}`;
  const numbers = panel.querySelector("#numbers")!;
  if (numbers.textContent !== text) numbers.textContent = text;
}

/** Everything a cheat could read here: where each bird is, its role, and the raw messages. */
export function showKnown(status: Status, snapshot: Snapshot): void {
  if (!isOpen || snapshot.tick % 5 !== 0) return; // four times a second is readable
  const rows = status.crew.map(({ id, bird }) => {
    const row = document.createElement("tr");
    const player = snapshot.players.find((player) => player.id === id);
    const place = player ? placeName(player) : NOT_SENT;
    const role = knownRole(status, id, player);
    for (const text of [BIRDS[bird] ?? "Bird", place, role]) {
      const cell = row.insertCell();
      cell.textContent = text;
      cell.className = text === NOT_SENT ? "secret" : "";
    }
    return row;
  });
  known.querySelector("tbody")!.replaceChildren(...rows);
  known.querySelector("pre")!.textContent = JSON.stringify([status, snapshot], null, 1);
}

const NOT_SENT = "not sent";

function knownRole(status: Status, id: string, player?: PlayerView): string {
  if (status.phase === "lobby") return "not dealt yet";
  if (id === status.you) return `${status.role} (you)`;
  if (status.fellowWreckers.includes(id)) return "wrecker";
  // The type says this cannot be there. A cheat would look anyway, so we do too.
  if (player && "role" in player) return `${player.role} (leaked!)`;
  return NOT_SENT;
}

function slider(id: string, onChange: (value: number) => void): void {
  const input = panel.querySelector<HTMLInputElement>(`#${id}`)!;
  const output = panel.querySelector<HTMLOutputElement>(`output[for=${id}]`)!;
  const update = () => {
    output.textContent = `${input.value} ms`;
    onChange(input.valueAsNumber);
  };
  input.addEventListener("input", update);
  update();
}

function checkbox(id: string, onChange: (on: boolean) => void): void {
  const input = panel.querySelector<HTMLInputElement>(`#${id}`)!;
  input.addEventListener("change", () => onChange(input.checked));
  onChange(input.checked);
}
