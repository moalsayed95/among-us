// The end of a match: who won, why, and who everybody really was.
import { BIRDS, type CrewMember, type Role, type Status } from "../shared/protocol.ts";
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
  const group = (label: string, was: Role, members: CrewMember[]) => {
    const block = document.createElement("section");
    block.className = was;
    const heading = document.createElement("h3");
    heading.textContent = label;
    const row = document.createElement("ul");
    for (const { id, bird } of members) {
      const item = document.createElement("li");
      const name = document.createElement("b");
      name.textContent = BIRDS[bird]! + (id === you ? " (you)" : "");
      item.append(portrait(bird), name);
      row.append(item);
    }
    block.append(heading, row);
    return block;
  };
  const wreckers = crew.filter(({ id }) => isWrecker(id));
  birds.replaceChildren(
    group(wreckers.length === 1 ? "The Wrecker" : "The Wreckers", "wrecker", wreckers),
    group("The Keepers", "keeper", crew.filter(({ id }) => !isWrecker(id))),
  );
}
