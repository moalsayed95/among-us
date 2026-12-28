// Meetings: everyone comes to the bell, talks, and votes someone off the island.
import {
  BELL_REST,
  isAtBell,
  lanternWithinReach,
  TALK_TICKS,
  VERDICT_TICKS,
  VOTE_TICKS,
} from "../shared/meeting.ts";
import type { Said, Verdict } from "../shared/protocol.ts";
import { startingPlace } from "../shared/world.ts";
import { stopWork } from "./jobs.ts";
import type { Match, Player } from "./match.ts";
import { endEmergency } from "./sabotage.ts";
import { becomeEcho } from "./strike.ts";

export type Meeting = {
  /** Who called it. */
  caller: string;
  /** Whose lantern was found, or null if somebody rang the bell. */
  lantern: string | null;
  /** Who has said enough and wants to vote. */
  ready: Set<string>;
  /** Private until the verdict: who voted for whom. Null is a vote for nobody. */
  votes: Map<string, string | null>;
  verdict: Verdict | null;
  /** What was said, and who heard it. */
  talk: { said: Said; heardBy: Set<string> }[];
};

export const livingIn = (match: Match): Player[] =>
  [...match.players.values()].filter((player) => player.alive);

export function report(match: Match, by: Player): boolean {
  if (match.phase !== "roaming" || !by.alive) return false;
  const lantern = lanternWithinReach(by, match.lanterns);
  if (!lantern) return false;
  gather(match, by, lantern.id);
  return true;
}

/** Everyone may ring the bell once in a match. */
export function ring(match: Match, by: Player): boolean {
  if (match.phase !== "roaming" || !by.alive || by.hasRung) return false;
  // Nobody may call the others away while something is wrong on the island.
  if (match.emergency || match.tick < match.bellReadyAt || !isAtBell(by)) return false;
  by.hasRung = true;
  gather(match, by, null);
  return true;
}

function gather(match: Match, caller: Player, lantern: string | null): void {
  match.meeting = { caller: caller.id, lantern, ready: new Set(), votes: new Map(), verdict: null, talk: [] };
  match.phase = "meeting";
  match.phaseEndsAt = match.tick + TALK_TICKS;

  // The roll call. Only now do the living learn who is missing.
  for (const player of match.players.values()) {
    if (!player.alive) match.missing.add(player.id);
    stopWork(player);
  }
  match.lanterns = [];
  if (match.emergency) endEmergency(match);
  const living = livingIn(match);
  living.forEach((player, i) => Object.assign(player, startingPlace(i, living.length)));
}

/** When every living player is ready, there is nothing left to wait for. */
export function readyToVote(match: Match, player: Player): boolean {
  if (match.phase !== "meeting" || !player.alive) return false;
  match.meeting!.ready.add(player.id);
  if (livingIn(match).every(({ id }) => match.meeting!.ready.has(id))) startVoting(match);
  return true;
}

export function startVoting(match: Match): void {
  match.phase = "voting";
  match.phaseEndsAt = match.tick + VOTE_TICKS;
}

/** A vote is final, like a pebble dropped in a jar. */
export function vote(match: Match, voter: Player, target: string | null): boolean {
  if (match.phase !== "voting" || !voter.alive) return false;
  const { votes } = match.meeting!;
  if (votes.has(voter.id)) return false;
  if (target !== null && !match.players.get(target)?.alive) return false;
  votes.set(voter.id, target);
  if (livingIn(match).every(({ id }) => votes.has(id))) countVotes(match);
  return true;
}

export function countVotes(match: Match): void {
  const { votes } = match.meeting!;
  const count = new Map<string | null, number>();
  for (const target of votes.values()) count.set(target, (count.get(target) ?? 0) + 1);
  // Somebody leaves only with more votes than everyone else and than "nobody".
  const [first, second] = [...count].sort((a, b) => b[1] - a[1]);
  const isClear = first !== undefined && first[1] > (second?.[1] ?? 0);
  const rowed = isClear ? first[0] : null;

  match.meeting!.verdict = {
    rowed,
    votes: [...votes].map(([from, target]) => ({ from, for: target })),
  };
  if (rowed !== null) {
    becomeEcho(match.players.get(rowed)!);
    match.missing.add(rowed);
  }
  match.phase = "verdict";
  match.phaseEndsAt = match.tick + VERDICT_TICKS;
}

/** Forget a player who closed the page, or the others would wait for their vote. */
export function leaveMeeting(match: Match, id: string): void {
  const { meeting } = match;
  if (!meeting) return;
  meeting.ready.delete(id);
  meeting.votes.delete(id);
  for (const [voter, target] of meeting.votes) if (target === id) meeting.votes.set(voter, null);
  const living = livingIn(match);
  if (match.phase === "meeting" && living.every((p) => meeting.ready.has(p.id))) startVoting(match);
  else if (match.phase === "voting" && living.every((p) => meeting.votes.has(p.id))) countVotes(match);
}

export function restBell(match: Match): void {
  match.bellReadyAt = match.tick + BELL_REST;
}
