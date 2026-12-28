// The end of a match: who won, why, and who everybody really was.
import { BIRDS, type Status } from "../shared/protocol.ts";
import { portrait } from "./portrait.ts";
import { setText } from "./text.ts";

const screen = document.querySelector<HTMLElement>("#over")!;
const title = screen.querySelector("h2")!;
const reason = document.querySelector<HTMLElement>("#over-reason")!;
const result = document.querySelector<HTMLElement>("#over-result")!;
const birds = document.querySelector<HTMLElement>("#over-birds")!;
const waiting = document.querySelector<HTMLElement>("#over-waiting")!;

const REASONS = {
  lamp: "Every job is done, and the lamp burns until morning.",
  caught: "Every Wrecker is gone.",
  outnumbered: "Too few Keepers are left to stop them.",
} as const;

let shown = "";

export function showOver(status: Status): void {
  const { outcome, crew, role, host, you } = status;
  screen.hidden = outcome === null;
  const now = JSON.stringify([outcome, crew, host]);
  if (!outcome || now === shown) return;
  shown = now;

  screen.dataset.winner = outcome.winner;
  setText(title, outcome.winner === "keeper" ? "The lamp still burns" : "The lamp goes dark");
  setText(reason, REASONS[outcome.reason]);
  setText(result, role === outcome.winner ? "You win" : "You lose");
  const hostBird = BIRDS[crew.find((member) => member.id === host)?.bird ?? 0];
  setText(waiting, host === you ? "" : `The ${hostBird} can start another match.`);

  const isWrecker = (id: string) => outcome.wreckers.includes(id);
  const sorted = [...crew].sort((a, b) => Number(isWrecker(b.id)) - Number(isWrecker(a.id)));
  birds.replaceChildren(
    ...sorted.map(({ id, bird }) => {
      const card = document.createElement("li");
      const name = document.createElement("b");
      name.textContent = BIRDS[bird]! + (id === you ? " (you)" : "");
      const was = document.createElement("small");
      was.textContent = isWrecker(id) ? "Wrecker" : "Keeper";
      card.className = isWrecker(id) ? "wrecker" : "keeper";
      card.append(portrait(bird), name, was);
      return card;
    }),
  );
}
