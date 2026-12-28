// Deals the secret roles. Only the server runs this, so only the server knows.
import { randomInt } from "node:crypto";
import { wreckersFor } from "../shared/protocol.ts";
import type { Match } from "./match.ts";

/** Returns a whole number from 0 up to, but not including, `limit`. */
export type Pick = (limit: number) => number;

/**
 * Draw names from a hat: take one out, make that bird a Wrecker, repeat. Every
 * group of birds is equally likely.
 *
 * `randomInt` cannot be predicted. Math.random can: from enough of its numbers,
 * someone can work out the next ones. Tests pass their own `pick`.
 */
export function dealRoles(match: Match, pick: Pick = randomInt): void {
  const hat = [...match.players.values()];
  const wreckers = wreckersFor(hat.length);
  for (const player of hat) player.role = "keeper";
  for (let i = 0; i < wreckers; i++) {
    const [drawn] = hat.splice(pick(hat.length), 1);
    drawn!.role = "wrecker";
  }
}
