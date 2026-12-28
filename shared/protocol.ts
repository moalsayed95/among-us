// Every message that crosses the network, in one place.
// Both sides import this file, so they cannot disagree about the format.
import { EMERGENCIES, type Emergency, type EmergencyKind } from "./emergency.ts";
import type { Job } from "./jobs.ts";
import { MAX_TEXT } from "./meeting.ts";

/** Which movement keys a player is holding. An intention, never a position. */
export type Keys = {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
};

/**
 * One step of walking: these keys, held for one tick. Steps are numbered from 1,
 * so the server can say which ones it has done.
 */
export type Step = { number: number; keys: Keys };

/**
 * The first message on every connection. A new player has no seat yet. Someone
 * who comes back shows the secret that came with theirs.
 */
export type Hello = { type: "hello"; seat: string | null };

/**
 * Browser to server. "input" goes once per step, and a bird that stands still
 * sends nothing. "start" and "end" only count when they come from the host.
 * "leave" gives up your seat. A connection that is only lost does not.
 * "work" says that the player holds the key, not that anything is finished.
 * "strike" does not say whom, and "sabotage" does not say where.
 */
export type ClientMessage =
  | ({ type: "input" } & Step)
  | { type: "work"; on: boolean }
  | { type: "strike" }
  | { type: "sabotage"; kind: EmergencyKind }
  | { type: "report" }
  | { type: "ring" }
  | { type: "ready" }
  | { type: "vote"; for: string | null }
  | { type: "say"; text: string }
  | { type: "start" }
  | { type: "end" }
  | { type: "leave" };

/** Where a match is. The server moves it along, browsers only show it. */
export type Phase = "lobby" | "dealing" | "roaming" | "meeting" | "voting" | "verdict" | "over";

/** Keepers keep the lamp burning. Wreckers try to put it out. */
export type Role = "keeper" | "wrecker";

/**
 * What one player is allowed to know about a player on the island. There is no
 * role here on purpose: a role in this list would be a role sent to everyone.
 */
export type PlayerView = {
  id: string;
  /** Which bird this is: an index into BIRDS. */
  bird: number;
  x: number;
  y: number;
  /** Only there while the bird is working, or pretending to. Nobody can tell which. */
  working?: true;
  /** Only there for an Echo, and only Echoes ever receive one. */
  echo?: true;
};

/** What stays behind when a bird is dragged under. */
export type Lantern = { id: string; bird: number; x: number; y: number };

/** How a match ended: the lamp is fed, the Wreckers are gone, too few are left, or a ship is lost. */
export type Outcome = { winner: Role; reason: "lamp" | "caught" | "outnumbered" | "ship" };

/** Server to browser, 20 times a second: only what changes all the time. */
export type Snapshot = {
  type: "snapshot";
  tick: number;
  /** The last of your steps that this snapshot includes. */
  lastStep: number;
  /** You, and whoever your light reaches. A bird that is not here is only unseen. */
  players: PlayerView[];
};

/**
 * One line of the crew list. `missing` only changes at a roll call. `away` is there
 * while the connection is lost, but never while birds roam the island.
 */
export type CrewMember = { id: string; bird: number; missing: boolean; away?: true };

export type Verdict = {
  /** Who is rowed off the island, or null for nobody. */
  rowed: string | null;
  votes: { from: string; for: string | null }[];
};

export type MeetingView = {
  caller: string;
  /** Whose lantern was found, or null if somebody rang the bell. */
  lantern: string | null;
  ready: string[];
  /** Who has voted. Not for whom: that stays secret until the verdict. */
  voted: string[];
  verdict: Verdict | null;
};

/**
 * Server to browser, only when something in it changed. It is always the whole
 * status and never just the difference, so the newest one is all you need.
 */
export type Status = {
  type: "status";
  /** The id of the player this was built for. */
  you: string;
  phase: Phase;
  /** The tick at which this phase ends by itself, or null if it does not. */
  phaseEndsAt: number | null;
  /** The id of the player who may start and end the match. */
  host: string;
  /** Everyone in this match. */
  crew: CrewMember[];
  /** Your own role, or null in the lobby. */
  role: Role | null;
  /** The ids of the other Wreckers if you are one. Always empty for a Keeper. */
  fellowWreckers: string[];
  /** False once you are an Echo. */
  alive: boolean;
  /** The tick from which you can strike. Always null for a Keeper. */
  strikeReadyAt: number | null;
  /** The tick from which Wreckers can set off an emergency. Always null for a Keeper. */
  sabotageReadyAt: number | null;
  /** What has gone wrong on the island. Everyone knows that, but nobody knows whose work it is. */
  emergency: Emergency | null;
  /** The dropped lanterns that your light reaches. */
  lanterns: Lantern[];
  /** The tick from which you can ring the bell, or null if you already did. */
  bellReadyAt: number | null;
  meeting: MeetingView | null;
  /** Null until the match is over. Only then does everyone learn every role. */
  outcome: (Outcome & { wreckers: string[] }) | null;
  /** Your own jobs. A Wrecker has a list too, to pretend with. */
  jobs: Job[];
  /**
   * What you are working on, and the ticks between which that happens: a job by its
   * id, or null for putting an emergency right.
   */
  work: { id: number | null; from: number; until: number } | null;
  /** How many jobs had fed the lamp when the tide last turned. */
  lamp: { done: number; total: number };
};

/** Server to browser, once, when a bird says something in a meeting. */
export type Said = { type: "said"; from: string; text: string; echo?: true };

/**
 * Server to browser, first of all. The secret is the only proof that this bird is
 * yours, so nobody else ever receives it. That is why it is not in the status.
 */
export type Seat = { type: "seat"; secret: string };

/**
 * Server to browser, when a player comes back during a meeting: what this player
 * has heard so far. It replaces what the browser shows, so nothing appears twice.
 */
export type Talk = { type: "talk"; lines: Said[] };

export type ServerMessage = Seat | Snapshot | Status | Said | Talk;

export const BIRDS = [
  "Puffin",
  "Heron",
  "Gull",
  "Pelican",
  "Cormorant",
  "Tern",
  "Oystercatcher",
  "Gannet",
  "Eider",
  "Petrel",
] as const;

export const MIN_PLAYERS = 4;
export const MAX_PLAYERS = BIRDS.length;

/** How many Wreckers hide in a match. Everyone may know this number. */
export function wreckersFor(players: number): number {
  return players >= 7 ? 2 : 1;
}

/** Why the server closed a connection. Codes 4000 to 4999 are ours to define. */
export const CLOSE = {
  badRoom: 4000,
  roomFull: 4001,
  serverFull: 4002,
  matchRunning: 4003,
  noHello: 4004,
  movedAway: 4005,
} as const;

export function isRoomCode(code: string): boolean {
  return /^[A-Z0-9]{4,8}$/.test(code);
}

/**
 * Types vanish when the program runs, and anyone can send us anything.
 * So check the data, then copy out only the fields we expect.
 * Returns null for anything that is not a valid message.
 */
export function parseClientMessage(text: string): ClientMessage | null {
  const data = parseObject(text);
  if (!data) return null;
  switch (data.type) {
    case "start":
    case "end":
    case "strike":
    case "report":
    case "ring":
    case "ready":
    case "leave":
      return { type: data.type };
    case "vote":
      return typeof data.for === "string" || data.for === null
        ? { type: "vote", for: data.for }
        : null;
    case "sabotage": {
      const kind = EMERGENCIES.find((known) => known === data.kind);
      return kind ? { type: "sabotage", kind } : null;
    }
    case "say": {
      if (typeof data.text !== "string") return null;
      // Line breaks and other control characters could mess up the page.
      const text = data.text.replace(/\p{C}+/gu, " ").trim().slice(0, MAX_TEXT);
      return text ? { type: "say", text } : null;
    }
  }
  if (data.type === "work") {
    return typeof data.on === "boolean" ? { type: "work", on: data.on } : null;
  }
  if (data.type !== "input" || !isObject(data.keys)) return null;

  const { number } = data;
  if (typeof number !== "number" || !Number.isSafeInteger(number) || number < 1) return null;

  const { up, down, left, right } = data.keys;
  if (
    typeof up !== "boolean" ||
    typeof down !== "boolean" ||
    typeof left !== "boolean" ||
    typeof right !== "boolean"
  ) {
    return null;
  }
  return { type: "input", number, keys: { up, down, left, right } };
}

export function parseHello(text: string): Hello | null {
  const data = parseObject(text);
  if (data?.type !== "hello") return null;
  return { type: "hello", seat: typeof data.seat === "string" ? data.seat : null };
}

function parseObject(text: string): Record<string, unknown> | null {
  try {
    const data: unknown = JSON.parse(text);
    return isObject(data) ? data : null;
  } catch {
    return null;
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
