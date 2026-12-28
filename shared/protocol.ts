// Every message that crosses the network, in one place.
// Both sides import this file, so they cannot disagree about the format.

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
 * Browser to server. "input" goes once per step, and a bird that stands still
 * sends nothing. "start" and "end" only count when they come from the host.
 */
export type ClientMessage = ({ type: "input" } & Step) | { type: "start" } | { type: "end" };

/** Where a match is. The server moves it along, browsers only show it. */
export type Phase = "lobby" | "dealing" | "roaming";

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
};

/** Server to browser, 20 times a second: only what changes all the time. */
export type Snapshot = {
  type: "snapshot";
  tick: number;
  /** The last of your steps that this snapshot includes. */
  lastStep: number;
  players: PlayerView[];
};

/** One line of the crew list. */
export type CrewMember = { id: string; bird: number };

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
};

export type ServerMessage = Snapshot | Status;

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
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }

  if (!isObject(data)) return null;
  if (data.type === "start" || data.type === "end") return { type: data.type };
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

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
