// Shows your own role: the full-screen reveal, then a badge in the header.
// This file cannot leak anything. All it has is what the server sent.
import { BIRDS, type Snapshot, wreckersFor } from "../shared/protocol.ts";
import { STEP_SECONDS } from "../shared/world.ts";

const reveal = document.querySelector<HTMLElement>("#reveal")!;
const title = document.querySelector<HTMLElement>("#reveal-title")!;
const goal = document.querySelector<HTMLElement>("#reveal-goal")!;
const others = document.querySelector<HTMLElement>("#reveal-others")!;
const countdown = document.querySelector<HTMLElement>("#reveal-countdown")!;
const badge = document.querySelector<HTMLElement>("#role")!;

const NAMES = { keeper: "Keeper", wrecker: "Wrecker" } as const;
const GOALS = {
  keeper: "Keep the lamp burning until morning.",
  wrecker: "Put out the lamp, and don't get caught.",
} as const;

export function showRole(snapshot: Snapshot): void {
  const { role, phase, phaseEndsAt, tick } = snapshot;

  badge.hidden = role === null;
  reveal.hidden = role === null || phase !== "dealing";
  if (role === null) return;

  setText(badge, `You are a ${NAMES[role]}`);
  badge.dataset.role = role;
  if (reveal.hidden) return;

  reveal.dataset.role = role;
  setText(title, `You are a ${NAMES[role]}`);
  setText(goal, GOALS[role]);
  setText(others, role === "wrecker" ? aboutFellows(snapshot) : aboutWreckers(snapshot));
  const seconds = Math.ceil(((phaseEndsAt ?? tick) - tick) * STEP_SECONDS);
  setText(countdown, `The match begins in ${seconds}`);
}

function aboutWreckers({ players }: Snapshot): string {
  return wreckersFor(players.length) === 1
    ? "One of the others is a Wrecker."
    : "Two of the others are Wreckers.";
}

function aboutFellows({ players, fellowWreckers }: Snapshot): string {
  const names = players
    .filter((player) => fellowWreckers.includes(player.id))
    .map((player) => BIRDS[player.bird]);
  return names.length === 0 ? "You work alone." : `The ${names.join(" and the ")} is with you.`;
}

function setText(element: HTMLElement, value: string): void {
  if (element.textContent !== value) element.textContent = value;
}
