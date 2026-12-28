// The true state of one match, and the only code that changes it.
// Nothing here knows about sockets, so tests can play a match without a network.
import { BIRDS, MAX_PLAYERS, type Step } from "../shared/protocol.ts";
import { move, STEP_SECONDS, startingPlace } from "../shared/world.ts";

// A slow moment on the network makes steps arrive late and all at once. A player
// may catch up on this many (half a second). Older ones are dropped.
const MAX_SAVED_STEPS = 10;
// Browser clocks run slightly fast or slow. Without this slack, a fast one would
// build up a queue that never empties. It is also the most a cheat can gain.
const CLOCK_SLACK = 1.05;
// Leave up to this many steps waiting. They cover for the next late one, so the
// bird keeps an even pace on everyone else's screen.
const COMFORTABLE_QUEUE = 2;

export type Player = {
  id: string;
  bird: number;
  x: number;
  y: number;
  /** Private: steps we have not done yet, which tell where this player will go. */
  waiting: Step[];
  /** The number of the last step we did. */
  lastStep: number;
  /** How many steps this player may take now. Time fills it, walking empties it. */
  allowance: number;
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
    waiting: [],
    lastStep: 0,
    allowance: 0,
  };
  match.players.set(player.id, player);
  return player;
}

/** Put a step in the queue. The next tick does the walking. */
export function addStep(player: Player, step: Step): void {
  const newest = player.waiting.at(-1)?.number ?? player.lastStep;
  if (step.number <= newest) return;
  player.waiting.push(step);
  if (player.waiting.length > MAX_SAVED_STEPS) player.waiting.shift();
}

/** Advance the match by one tick: 1/20 of a second. */
export function advance(match: Match): void {
  match.tick += 1;
  for (const player of match.players.values()) {
    player.allowance = Math.min(player.allowance + CLOCK_SLACK, MAX_SAVED_STEPS);
    walk(player);
    if (player.waiting.length > COMFORTABLE_QUEUE) walk(player);
  }
}

/** Do one waiting step, if there is one and the player has the time for it. */
function walk(player: Player): void {
  if (player.allowance < 1) return;
  const step = player.waiting.shift();
  if (!step) return;
  const { x, y } = move(player, step.keys, STEP_SECONDS);
  player.x = x;
  player.y = y;
  player.lastStep = step.number;
  player.allowance -= 1;
}
