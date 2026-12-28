// The action button and its key. It offers what the server would allow: both use
// the same check, on the same positions. The server still has the last word.
import { JOBS, jobWithinReach, nextStep } from "../shared/jobs.ts";
import type { ClientMessage, Snapshot, Status } from "../shared/protocol.ts";
import { isTyping } from "./keyboard.ts";
import { setText } from "./text.ts";

const use = document.querySelector<HTMLButtonElement>("#use")!;
const useText = use.querySelector("b")!;
const fill = use.querySelector<HTMLElement>(".fill")!;

export function onAction(send: (message: ClientMessage) => void): void {
  let holding = false;
  const hold = (on: boolean) => {
    if (holding === on) return;
    holding = on;
    send({ type: "work", on });
  };

  window.addEventListener("keydown", (event) => {
    if (event.code !== "KeyE" || event.repeat || isTyping(event)) return;
    if (!use.hidden) hold(true);
  });
  window.addEventListener("keyup", (event) => {
    if (event.code === "KeyE") hold(false);
  });
  window.addEventListener("blur", () => hold(false));
  use.addEventListener("pointerdown", () => hold(true));
  window.addEventListener("pointerup", () => hold(false));
  window.addEventListener("pointercancel", () => hold(false));
}

export function showAction(status: Status, { tick, players }: Snapshot): void {
  const you = players.find((player) => player.id === status.you);
  const { work } = status;
  const job = work
    ? status.jobs.find((job) => job.id === work.id)
    : you && status.phase === "roaming" && jobWithinReach(you, status.jobs);
  use.hidden = !job;
  if (!job) return;

  setText(useText, `${work ? "" : "Hold: "}${nextStep(job)?.what ?? JOBS[job.id]!.name}`);
  const part = work ? (tick - work.from) / (work.until - work.from) : 0;
  fill.style.width = `${Math.min(1, part) * 100}%`;
}
