// Jobs: who has which, who is working, and how far the lamp is.
import { fixWithinReach } from "../shared/emergency.ts";
import { JOBS, JOBS_EACH, isDone, jobWithinReach, nextStep } from "../shared/jobs.ts";
import { TICKS_PER_SECOND } from "../shared/ticks.ts";
import type { Match, Player, Work } from "./match.ts";
import type { Pick } from "./roles.ts";
import { fixSpot } from "./sabotage.ts";

/**
 * Everyone gets a list, Wreckers too. Theirs looks and works the same, so a
 * Wrecker can pretend, but it never feeds the lamp.
 */
export function dealJobs(match: Match, pick: Pick): void {
  for (const player of match.players.values()) {
    const hat = JOBS.map((_, id) => id);
    player.jobs = Array.from({ length: JOBS_EACH }, () => {
      const [id] = hat.splice(pick(hat.length), 1);
      return { id: id!, step: 0 };
    });
  }
}

/**
 * The browser only says "I hold the key". The server looks up which job is
 * within reach and keeps the time, so no message can claim that a job is done.
 */
export function startWork(match: Match, player: Player): boolean {
  if (match.phase !== "roaming" || player.work) return false;
  const found = workFor(match, player);
  if (!found) return false;
  player.work = {
    on: found.on,
    from: match.tick,
    until: match.tick + found.seconds * TICKS_PER_SECOND,
    // Steps that were sent before the key was pressed are still on their way
    // through the queue. They do not count as walking off.
    lastStepBefore: player.waiting.at(-1)?.number ?? player.lastStep,
  };
  return true;
}

/**
 * An emergency comes before a job. Echoes cannot help with one: if a false light
 * went out with nobody near it, the living would know that somebody is dead.
 */
function workFor(match: Match, player: Player): { on: Work; seconds: number } | null {
  const spot = player.alive ? fixWithinReach(player, match.emergency) : -1;
  if (spot !== -1) return { on: { spot }, seconds: match.emergency!.spots[spot]!.seconds };
  const job = jobWithinReach(player, player.jobs);
  return job ? { on: { job }, seconds: nextStep(job)!.seconds } : null;
}

export function stopWork(player: Player): void {
  player.work = null;
}

/** Called on every tick. Finishes the step when its time is up. */
export function keepWorking(match: Match, player: Player): void {
  const { work } = player;
  if (!work) return;
  const { on } = work;
  const isTooLate = "spot" in on && (match.emergency?.spots[on.spot]?.fixed ?? true);
  // It walked off, or another bird was faster.
  if (player.lastStep > work.lastStepBefore || isTooLate) stopWork(player);
  else if (match.tick >= work.until) {
    stopWork(player);
    if ("spot" in on) fixSpot(match, on.spot);
    else on.job.step += 1;
  }
}

/** Only Keepers' jobs count. */
export function countJobs(match: Match): { done: number; total: number } {
  const jobs = [...match.players.values()]
    .filter((player) => player.role === "keeper")
    .flatMap((player) => player.jobs);
  return { done: jobs.filter(isDone).length, total: jobs.length };
}

/**
 * Tell everyone how the lamp is doing, but only when the tide turns.
 *
 * If the lamp rose the moment a job was finished, a program could watch who had
 * just stopped working. A bird that finishes and the lamp rises: a Keeper. It
 * finishes and nothing happens: a Wrecker.
 */
export function readLamp(match: Match): void {
  match.lamp = countJobs(match);
}
