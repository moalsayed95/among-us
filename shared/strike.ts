// When a Wrecker can drag somebody under. The server decides with this, and a
// Wrecker's browser uses it to light up the button.
import type { Point } from "./map.ts";
import { wreckersFor } from "./protocol.ts";
import { TICKS_PER_SECOND } from "./ticks.ts";
import { wallBetween } from "./world.ts";

export const STRIKE_REACH = 95;

/**
 * The wait after every strike, and at the start of every round, in ticks. With
 * few Keepers for each Wrecker, every strike weighs more, so the wait is longer.
 * The numbers come from hundreds of matches between practice birds.
 */
export function strikeRest(players: number): number {
  const wreckers = wreckersFor(players);
  const keepersEach = (players - wreckers) / wreckers;
  const seconds = 28 + 22 * Math.max(0, 4 - keepersEach);
  return Math.round(seconds * TICKS_PER_SECOND);
}

/** The nearest of these birds, if one is close enough and not behind a wall. */
export function nearestWithinReach<T extends Point>(from: Point, others: Iterable<T>): T | undefined {
  let nearest: T | undefined;
  let shortest = STRIKE_REACH;
  for (const other of others) {
    const distance = Math.hypot(other.x - from.x, other.y - from.y);
    if (distance > shortest || wallBetween(from, other)) continue;
    nearest = other;
    shortest = distance;
  }
  return nearest;
}
