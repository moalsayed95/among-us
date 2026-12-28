// The action button and its key. It offers what the server would allow: both use
// the same check, on the same positions. The server still has the last word.
import { fixWithinReach } from "../shared/emergency.ts";
import { JOBS, jobWithinReach, nextStep } from "../shared/jobs.ts";
import { isAtBell, lanternWithinReach } from "../shared/meeting.ts";
import { BIRDS, type ClientMessage, type Snapshot, type Status } from "../shared/protocol.ts";
import { nearestWithinReach } from "../shared/strike.ts";
import { TICKS_PER_SECOND } from "../shared/ticks.ts";
import { isTyping } from "./keyboard.ts";
import { setText } from "./text.ts";

const use = document.querySelector<HTMLButtonElement>("#use")!;
const useText = use.querySelector("b")!;
const fill = use.querySelector<HTMLElement>(".fill")!;

/** What a press of E calls out, if it is not work. */
let call: "report" | "ring" | null = null;

export function onAction(send: (message: ClientMessage) => void): void {
  let holding = false;
  const hold = (on: boolean) => {
    if (on && call) return send({ type: call });
    if (holding === on) return;
    holding = on;
    send({ type: "work", on });
  };

  const strikeNow = () => {
    if (!strike.hidden && !strike.disabled) send({ type: "strike" });
  };
  strike.addEventListener("click", strikeNow);
  window.addEventListener("keydown", (event) => {
    if (event.code === "KeyF" && !event.repeat && !isTyping(event)) strikeNow();
  });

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

const strike = document.querySelector<HTMLButtonElement>("#strike")!;
const strikeText = strike.querySelector("b")!;

function showStrike(status: Status, { tick, players }: Snapshot): void {
  const { strikeReadyAt, fellowWreckers } = status;
  strike.hidden = strikeReadyAt === null || status.phase !== "roaming";
  if (strikeReadyAt === null) return;

  const you = players.find((player) => player.id === status.you)!;
  const others = players.filter(({ id }) => id !== status.you && !fellowWreckers.includes(id));
  const victim = nearestWithinReach(you, others);
  const seconds = Math.ceil((strikeReadyAt - tick) / TICKS_PER_SECOND);
  strike.disabled = seconds > 0 || !victim;
  if (seconds > 0) setText(strikeText, `Catching your breath, ${seconds}`);
  else if (victim) setText(strikeText, `Drag the ${BIRDS[victim.bird]} under`);
  else setText(strikeText, "Nobody is close enough");
}

export function showAction(status: Status, snapshot: Snapshot): void {
  showStrike(status, snapshot);
  const { tick, players } = snapshot;
  const you = players.find((player) => player.id === status.you);
  const { work } = status;
  const roaming = you !== undefined && status.phase === "roaming";
  const lantern = roaming && status.alive && lanternWithinReach(you, status.lanterns);
  // `work.id` is null while you put an emergency right.
  const reachable = roaming && status.alive ? fixWithinReach(you, status.emergency) : -1;
  const spot = !work || work.id === null ? status.emergency?.spots[reachable] : undefined;
  const job = work
    ? status.jobs.find((job) => job.id === work.id)
    : roaming && jobWithinReach(you, status.jobs);
  const task = spot ?? (job && (nextStep(job) ?? { what: JOBS[job.id]!.name }));
  const bell =
    !status.emergency && roaming && status.alive && status.bellReadyAt !== null && tick >= status.bellReadyAt && isAtBell(you);

  // A lantern matters more than an emergency, then come jobs, and then the bell.
  call = lantern ? "report" : !task && bell ? "ring" : null;
  use.hidden = !task && !call;
  use.classList.toggle("alarm", call === "report" || spot !== undefined);
  if (lantern) setText(useText, `Call a meeting: the ${BIRDS[lantern.bird]}'s lantern`);
  else if (!task) setText(useText, "Ring the storm bell");
  if (!task || lantern) {
    fill.style.width = "0";
    return;
  }

  setText(useText, `${work ? "" : "Hold: "}${task.what}`);
  const part = work ? (tick - work.from) / (work.until - work.from) : 0;
  fill.style.width = `${Math.min(1, part) * 100}%`;
}
