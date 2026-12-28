// Emergencies: Wreckers set them off, and living birds put them right.
import { randomInt } from "node:crypto";
import {
  DRAIN,
  type EmergencyKind,
  FALSE_LIGHTS,
  type FixSpot,
  SABOTAGE_REST,
  SHIP_TICKS,
} from "../shared/emergency.ts";
import type { Match, Player } from "./match.ts";
import type { Pick } from "./roles.ts";

/** One emergency at a time, and only from a living Wrecker who has waited. */
export function sabotage(match: Match, by: Player, kind: EmergencyKind, pick: Pick = randomInt): boolean {
  if (match.phase !== "roaming" || !by.alive || by.role !== "wrecker") return false;
  if (match.emergency || match.tick < match.sabotageReadyAt) return false;
  const spots: FixSpot[] = kind === "oil" ? [DRAIN] : FALSE_LIGHTS.map((side) => side[pick(side.length)]!);
  match.emergency = {
    kind,
    from: match.tick,
    until: kind === "ship" ? match.tick + SHIP_TICKS : null,
    spots: spots.map((spot) => ({ ...spot, fixed: false })),
  };
  return true;
}

export function fixSpot(match: Match, index: number): void {
  const spots = match.emergency!.spots;
  spots[index]!.fixed = true;
  if (spots.every(({ fixed }) => fixed)) endEmergency(match);
}

/** It is put right, or a meeting has called everyone away from it. */
export function endEmergency(match: Match): void {
  match.emergency = null;
  restSabotage(match);
}

/** All Wreckers share one wait, so two of them cannot take turns without a pause. */
export function restSabotage(match: Match): void {
  match.sabotageReadyAt = match.tick + SABOTAGE_REST;
}
