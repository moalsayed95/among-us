// Every message that crosses the network, in one place.
// Both sides import this file, so they cannot disagree about the format.

/** Which movement keys a player is holding. An intention, never a position. */
export type Keys = {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
};

/** Browser to server. */
export type ClientMessage = { type: "input"; keys: Keys };

/** What one player is allowed to know about a player on the island. */
export type PlayerView = {
  id: string;
  /** Which bird this is: an index into BIRDS. */
  bird: number;
  x: number;
  y: number;
};

/** Server to browser, once per tick. */
export type Snapshot = {
  type: "snapshot";
  tick: number;
  /** The id of the player this snapshot was built for. */
  you: string;
  players: PlayerView[];
};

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

export const MAX_PLAYERS = BIRDS.length;

/** Why the server closed a connection. Codes 4000 to 4999 are ours to define. */
export const CLOSE = { badRoom: 4000, roomFull: 4001, serverFull: 4002 } as const;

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

  if (!isObject(data) || data.type !== "input" || !isObject(data.keys)) return null;

  const { up, down, left, right } = data.keys;
  if (
    typeof up !== "boolean" ||
    typeof down !== "boolean" ||
    typeof left !== "boolean" ||
    typeof right !== "boolean"
  ) {
    return null;
  }
  return { type: "input", keys: { up, down, left, right } };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
