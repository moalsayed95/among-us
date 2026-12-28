// The end of a match: who won, why, and who everybody really was.
import { BIRDS, type Status } from "../shared/protocol.ts";
import { JettyRow } from "./row.ts";
import { setText } from "./text.ts";

const screen = document.querySelector<HTMLElement>("#over")!;
const title = screen.querySelector("h2")!;
const reason = document.querySelector<HTMLElement>("#over-reason")!;
const result = document.querySelector<HTMLElement>("#over-result")!;
const waiting = document.querySelector<HTMLElement>("#over-waiting")!;
const row = new JettyRow(screen.querySelector("canvas")!, screen.querySelector("ol")!);

const REASONS = {
  lamp: "Every job is done, and the lamp burns until morning.",
  caught: "Every Wrecker is gone.",
  outnumbered: "Too few Keepers are left to stop them.",
  ship: "A ship followed the false lights onto the rocks.",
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

  // Now everyone may know, so the Wreckers stand together at the front of the row.
  const isWrecker = (id: string) => outcome.wreckers.includes(id);
  const sorted = [...crew].sort((a, b) => Number(isWrecker(b.id)) - Number(isWrecker(a.id)));
  row.show(sorted, sorted.length, ({ id }) => ({
    note: (isWrecker(id) ? "Wrecker" : "Keeper") + (id === you ? ", you" : ""),
    className: isWrecker(id) ? "wrecker" : id === you ? "you" : "",
  }));
}

/** The lamp burns until morning, or the tower goes dark. */
export function drawOver(): void {
  const keepersWon = screen.dataset.winner === "keeper";
  if (!screen.hidden) row.draw(keepersWon ? 1 : 0, !keepersWon);
}
