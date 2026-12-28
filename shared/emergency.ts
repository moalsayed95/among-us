// The two emergencies Wreckers can set off, and how the others put them right.
import type { Point } from "./map.ts";
import { TICKS_PER_SECOND } from "./ticks.ts";
import { wallBetween } from "./world.ts";

export const EMERGENCIES = ["oil", "ship"] as const;
export type EmergencyKind = (typeof EMERGENCIES)[number];

/** A place where one living bird has to work for a while. */
export type FixSpot = Point & { place: string; what: string; seconds: number };

/** What everyone may know about an emergency. Not who began it. */
export type Emergency = {
  kind: EmergencyKind;
  from: number;
  /** The tick at which the Wreckers win, or null when there is no such deadline. */
  until: number | null;
  spots: (FixSpot & { fixed: boolean })[];
};

/** How close a bird must stand. */
export const FIX_REACH = 80;

/** Water in the oil: every Keeper's lantern burns low until somebody drains the tank. */
export const DRAIN: FixSpot = { place: "Oil store", x: 2505, y: 645, what: "Drain the water", seconds: 5 };

/**
 * A false light: Wreckers burn a fire on the rocks, and a ship steers for it.
 * There are always two, one from each list, so no bird can be at both.
 */
export const FALSE_LIGHTS: [FixSpot[], FixSpot[]] = [
  [falseLight("West cliff", 300, 1230), falseLight("North-west shore", 520, 640), falseLight("Seal rocks", 640, 1720)],
  [falseLight("East cliff", 2900, 1250), falseLight("North-east shore", 2700, 560), falseLight("Tide pools", 2560, 1690)],
];
export const SHIP_TICKS = 45 * TICKS_PER_SECOND;

/** After an emergency is over, and at the start of a round, Wreckers have to wait. */
export const SABOTAGE_REST = 25 * TICKS_PER_SECOND;

function falseLight(place: string, x: number, y: number): FixSpot {
  return { place, x, y, what: "Put out the false light", seconds: 3 };
}

/** The index of the spot a bird can work on from here, or -1. */
export function fixWithinReach(from: Point, emergency: Emergency | null): number {
  if (!emergency) return -1;
  return emergency.spots.findIndex(
    (spot) =>
      !spot.fixed &&
      Math.hypot(spot.x - from.x, spot.y - from.y) <= FIX_REACH &&
      !wallBetween(from, spot),
  );
}
