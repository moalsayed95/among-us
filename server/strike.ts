// A Wrecker drags a Keeper under. The Keeper becomes an Echo and leaves a lantern.
import { nearestWithinReach, strikeRest } from "../shared/strike.ts";
import { stopWork } from "./jobs.ts";
import type { Match, Player } from "./match.ts";

/**
 * The message names no victim: the server picks the nearest Keeper, at the place
 * where the server has everyone right now. If a strike and a bell arrive in the
 * same moment, whichever came first counts, because the other one then finds the
 * match in a different state.
 */
export function strike(match: Match, by: Player): boolean {
  if (match.phase !== "roaming" || !by.alive || by.role !== "wrecker") return false;
  if (match.tick < by.strikeReadyAt) return false;
  const keepers = [...match.players.values()].filter((p) => p.alive && p.role === "keeper");
  const victim = nearestWithinReach(by, keepers);
  if (!victim) return false;

  by.strikeReadyAt = match.tick + strikeRest(match.dealtTo);
  stopWork(by);
  match.lanterns.push({ id: victim.id, bird: victim.bird, x: victim.x, y: victim.y });
  becomeEcho(victim);
  return true;
}

export function becomeEcho(player: Player): void {
  player.alive = false;
  stopWork(player);
}

/** Nobody can strike in the first moments of a round. */
export function restWreckers(match: Match): void {
  const ready = match.tick + strikeRest(match.dealtTo);
  for (const player of match.players.values()) player.strikeReadyAt = ready;
}
