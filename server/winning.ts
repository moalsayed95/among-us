// When a match is won, and by whom.
import type { Outcome } from "../shared/protocol.ts";
import { countJobs, readLamp } from "./jobs.ts";
import type { Match } from "./match.ts";
import { livingIn } from "./meeting.ts";

export function outcomeOf(match: Match): Outcome | null {
  const living = livingIn(match);
  const wreckers = living.filter((player) => player.role === "wrecker").length;
  if (wreckers === 0) return { winner: "keeper", reason: "caught" };
  if (match.emergency?.until && match.tick >= match.emergency.until) {
    return { winner: "wrecker", reason: "ship" };
  }
  // From here the Wreckers can no longer be voted off.
  if (wreckers >= living.length - wreckers) return { winner: "wrecker", reason: "outnumbered" };
  const { done, total } = countJobs(match);
  if (done === total) return { winner: "keeper", reason: "lamp" };
  return null;
}

/**
 * Checked once per tick instead of after every strike, vote, job and lost
 * connection. One place cannot be forgotten when we add another way to win.
 */
export function endIfWon(match: Match): void {
  const outcome = outcomeOf(match);
  if (!outcome) return;
  match.outcome = outcome;
  match.phase = "over";
  match.phaseEndsAt = null;
  readLamp(match);
}
