// The true state of one match, and the only code that changes it.
// Nothing here knows about sockets, so tests can play a match without a network.
import { BIRDS, type Keys, MAX_PLAYERS } from "../shared/protocol.ts";
import { move, startingPlace, TICKS_PER_SECOND } from "../shared/world.ts";

export type Player = {
  id: string;
  bird: number;
  x: number;
  y: number;
  /** Private: it tells where this player is about to go. */
  keys: Keys;
};

export type Match = {
  tick: number;
  nextId: number;
  players: Map<string, Player>;
};

export function createMatch(): Match {
  return { tick: 0, nextId: 1, players: new Map() };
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
    keys: { up: false, down: false, left: false, right: false },
  };
  match.players.set(player.id, player);
  return player;
}

/** Advance the match by one tick: 1/20 of a second. */
export function advance(match: Match): void {
  match.tick += 1;
  for (const player of match.players.values()) {
    const { x, y } = move(player, player.keys, 1 / TICKS_PER_SECOND);
    player.x = x;
    player.y = y;
  }
}
