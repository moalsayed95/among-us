// When a meeting can be called, and how long each part of it takes.
import { BELL, type Point } from "./map.ts";
import type { Lantern } from "./protocol.ts";
import { TICKS_PER_SECOND } from "./ticks.ts";
import { wallBetween } from "./world.ts";

export const TALK_TICKS = 45 * TICKS_PER_SECOND;
export const VOTE_TICKS = 30 * TICKS_PER_SECOND;
export const VERDICT_TICKS = 8 * TICKS_PER_SECOND;
/** Nobody can ring the bell right after a round begins. */
export const BELL_REST = 15 * TICKS_PER_SECOND;

export const LANTERN_REACH = 110;
export const BELL_REACH = 130;

export const MAX_TEXT = 140;

export function lanternWithinReach(from: Point, lanterns: Lantern[]): Lantern | undefined {
  return lanterns.find(
    (lantern) =>
      Math.hypot(lantern.x - from.x, lantern.y - from.y) <= LANTERN_REACH &&
      !wallBetween(from, lantern),
  );
}

export function isAtBell(from: Point): boolean {
  return Math.hypot(BELL.x - from.x, BELL.y - from.y) <= BELL_REACH;
}
