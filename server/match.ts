// The true state of one match, and the only code that changes it.
// Nothing here knows about sockets, so tests can play a match without a network.
import { randomInt } from "node:crypto";
import type { Emergency } from "../shared/emergency.ts";
import type { Job } from "../shared/jobs.ts";
import {
  BIRDS,
  type Lantern,
  MAX_PLAYERS,
  MIN_PLAYERS,
  type Outcome,
  type Phase,
  type Role,
  type Step,
} from "../shared/protocol.ts";
import { type Tide, tideAt } from "../shared/tide.ts";
import { ashore, move, STEP_SECONDS, startingPlace, TICKS_PER_SECOND } from "../shared/world.ts";
import { clearSeats } from "./away.ts";
import { dealJobs, keepWorking, readLamp } from "./jobs.ts";
import { countVotes, leaveMeeting, type Meeting, restBell, startVoting } from "./meeting.ts";
import { dealRoles, type Pick } from "./roles.ts";
import { restSabotage } from "./sabotage.ts";
import { restWreckers } from "./strike.ts";
import { endIfWon } from "./winning.ts";

/** How long everyone stands still to read their role. */
export const DEALING_TICKS = 5 * TICKS_PER_SECOND;

// A slow moment on the network makes steps arrive late and all at once. A player
// may catch up on this many (half a second). Older ones are dropped.
const MAX_SAVED_STEPS = 10;
// Browser clocks run slightly fast or slow. Without this slack, a fast one would
// build up a queue that never empties. It is also the most a cheat can gain.
const CLOCK_SLACK = 1.05;
// Leave up to this many steps waiting. They cover for the next late one, so the
// bird keeps an even pace on everyone else's screen.
const COMFORTABLE_QUEUE = 2;

/** A job from the list, or one spot of the emergency by its index. */
export type Work = { job: Job } | { spot: number };

export type Player = {
  id: string;
  bird: number;
  x: number;
  y: number;
  /** The tick at which this player's connection was lost, or null while it is there. */
  awaySince: number | null;
  /** Private: the secret this whole game is about. Null in the lobby. */
  role: Role | null;
  /** False once this bird is an Echo. */
  alive: boolean;
  /** Private: the tick from which a Wrecker can strike. */
  strikeReadyAt: number;
  /** Everyone may ring the bell once. */
  hasRung: boolean;
  /** This player cannot speak again before this tick. */
  quietUntil: number;
  /** Private: this player's list. */
  jobs: Job[];
  /** What the player is busy with, or null. The ticks are when it began and ends. */
  work: { on: Work; from: number; until: number; lastStepBefore: number } | null;
  /** Private: steps we have not done yet, which tell where this player will go. */
  waiting: Step[];
  /** The number of the last step we did. */
  lastStep: number;
  /** How many steps this player may take now. Time fills it, walking empties it. */
  allowance: number;
};

export type Match = {
  tick: number;
  phase: Phase;
  /** The tick at which this phase ends by itself, or null if it does not. */
  phaseEndsAt: number | null;
  nextId: number;
  players: Map<string, Player>;
  /** How many players got a role when this match began. */
  dealtTo: number;
  /** Where birds were dragged under since the last meeting. */
  lanterns: Lantern[];
  /** Who was missing at the last roll call. */
  missing: Set<string>;
  bellReadyAt: number;
  /** Private: the tick from which Wreckers can set off an emergency. */
  sabotageReadyAt: number;
  emergency: Emergency | null;
  meeting: Meeting | null;
  outcome: Outcome | null;
  /** What everyone knows about the lamp: the count when the tide last turned. */
  lamp: { done: number; total: number };
};

export function createMatch(): Match {
  return {
    tick: 0,
    phase: "lobby",
    phaseEndsAt: null,
    nextId: 1,
    players: new Map(),
    dealtTo: 0,
    lanterns: [],
    missing: new Set(),
    bellReadyAt: 0,
    sabotageReadyAt: 0,
    emergency: null,
    meeting: null,
    outcome: null,
    lamp: { done: 0, total: 0 },
  };
}

/** Everything a match adds to a player, as it is before the match. */
const NEWCOMER = {
  role: null,
  alive: true,
  strikeReadyAt: 0,
  hasRung: false,
  quietUntil: 0,
  work: null,
};

/** Whoever has been here longest. When the host leaves, the next one takes over. */
export function hostOf(match: Match): Player | undefined {
  return match.players.values().next().value;
}

/** Only the host, only from the lobby, and only with enough birds. */
export function startMatch(match: Match, by: Player, pick: Pick = randomInt): boolean {
  if (by !== hostOf(match) || match.phase !== "lobby") return false;
  if (match.players.size < MIN_PLAYERS) return false;

  match.phase = "dealing";
  match.dealtTo = match.players.size;
  match.phaseEndsAt = match.tick + DEALING_TICKS;
  for (const player of match.players.values()) {
    Object.assign(player, startingPlace(player.bird, MAX_PLAYERS));
  }
  dealRoles(match, pick);
  dealJobs(match, pick);
  readLamp(match);
  return true;
}

/** Back to the lobby, to play again or to stop a match halfway. */
export function endMatch(match: Match, by: Player): boolean {
  if (by !== hostOf(match) || match.phase === "lobby") return false;
  match.phase = "lobby";
  match.phaseEndsAt = null;
  for (const player of match.players.values()) {
    Object.assign(player, NEWCOMER, { jobs: [] });
  }
  match.lanterns = [];
  match.missing.clear();
  match.emergency = null;
  match.meeting = null;
  match.outcome = null;
  return true;
}

/** Returns the new player, or null when every bird is taken. */
export function addPlayer(match: Match): Player | null {
  const taken = new Set([...match.players.values()].map((player) => player.bird));
  const bird = BIRDS.findIndex((_, index) => !taken.has(index));
  if (bird === -1) return null;

  const player: Player = {
    id: `p${match.nextId++}`,
    bird,
    ...startingPlace(bird, MAX_PLAYERS),
    ...NEWCOMER,
    jobs: [],
    awaySince: null,
    waiting: [],
    lastStep: 0,
    allowance: 0,
  };
  match.players.set(player.id, player);
  return player;
}

/** Someone left for good. The match goes on without them. */
export function removePlayer(match: Match, player: Player): void {
  match.players.delete(player.id);
  leaveMeeting(match, player.id);
}

/** Put a step in the queue. The next tick does the walking. */
export function addStep(player: Player, step: Step): void {
  const newest = player.waiting.at(-1)?.number ?? player.lastStep;
  if (step.number <= newest) return;
  player.waiting.push(step);
  if (player.waiting.length > MAX_SAVED_STEPS) player.waiting.shift();
}

/** What happens when the time of a phase is up. */
function nextPhase(match: Match): void {
  switch (match.phase) {
    case "meeting":
      return startVoting(match);
    case "voting":
      return countVotes(match);
    case "dealing":
    case "verdict":
      return startRound(match);
  }
}

/** Everyone may walk, work and strike. */
export function startRound(match: Match): void {
  match.phase = "roaming";
  match.phaseEndsAt = null;
  match.meeting = null;
  restWreckers(match);
  restSabotage(match);
  restBell(match);
}

/** Advance the match by one tick: 1/20 of a second. */
export function advance(match: Match): void {
  match.tick += 1;
  clearSeats(match);
  if (match.phaseEndsAt !== null && match.tick >= match.phaseEndsAt) nextPhase(match);
  const tide = tideAt(match.tick);
  const turned = tide !== tideAt(match.tick - 1);
  for (const player of match.players.values()) {
    if (turned) Object.assign(player, ashore(player, tide));
    if (match.phase !== "lobby" && match.phase !== "roaming") {
      standStill(player);
      continue;
    }
    player.allowance = Math.min(player.allowance + CLOCK_SLACK, MAX_SAVED_STEPS);
    walk(player, tide);
    if (player.waiting.length > COMFORTABLE_QUEUE) walk(player, tide);
    keepWorking(match, player);
  }
  if (match.phase === "roaming") endIfWon(match);
  if (!turned) return;
  for (const lantern of match.lanterns) Object.assign(lantern, ashore(lantern, tide));
  if (match.phase !== "lobby") readLamp(match);
}

/** Count the waiting steps as done, without doing them. */
export function standStill(player: Player): void {
  player.lastStep = player.waiting.at(-1)?.number ?? player.lastStep;
  player.waiting = [];
  player.allowance = 0;
}

/** Do one waiting step, if there is one and the player has the time for it. */
function walk(player: Player, tide: Tide): void {
  if (player.allowance < 1) return;
  const step = player.waiting.shift();
  if (!step) return;
  const { x, y } = move(player, step.keys, STEP_SECONDS, tide);
  player.x = x;
  player.y = y;
  player.lastStep = step.number;
  player.allowance -= 1;
}
