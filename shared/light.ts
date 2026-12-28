// How far a lantern shines, and what stops its light.
// The server decides with this whom it tells you about, and your browser draws
// the dark with it, so the picture and the truth have the same edge.
import type { Emergency } from "./emergency.ts";
import { halfDoor, LIGHTHOUSE, type Point, ROOMS, wallsOf } from "./map.ts";
import type { Role } from "./protocol.ts";

/** We look at the island at an angle, so a circle of light looks flat. */
export const FLAT = 0.74;

/** From a bird to the edge of its light, in world units. */
export const KEEPER_LIGHT = 430;
/** Wreckers know the dark, so they see a little further than the birds they hunt. */
export const WRECKER_LIGHT = 510;

/** What is left for a Keeper when there is water in the oil. */
export const LOW_LIGHT = 175;

export function lightReach(role: Role | null, emergency: Emergency | null): number {
  if (role === "wrecker") return WRECKER_LIGHT; // they keep a dry can for themselves
  return emergency?.kind === "oil" ? LOW_LIGHT : KEEPER_LIGHT;
}

type Line = { from: Point; to: Point };

/** Every wall as one line along its middle. Furniture is too low to stop light. */
const WALLS: Line[] = [...ROOMS.flatMap(wallsOf).map(middleLine), ...roundWall()];

/** Is this spot inside the light, with no wall in between? */
export function isLit(from: Point, to: Point, reach: number): boolean {
  const distance = Math.hypot(to.x - from.x, (to.y - from.y) / FLAT);
  return distance <= reach && clearPart(from, to) === 1;
}

/** How much of the way from one point to the other is clear: 1 is all of it. */
function clearPart(from: Point, to: Point): number {
  let part = 1;
  for (const wall of WALLS) part = Math.min(part, crossing(from, to, wall));
  return part;
}

/** Where a ray meets a wall, as a part of the ray, or 1 if it does not. */
function crossing(from: Point, to: Point, wall: Line): number {
  const ray = { x: to.x - from.x, y: to.y - from.y };
  const along = { x: wall.to.x - wall.from.x, y: wall.to.y - wall.from.y };
  const cross = ray.x * along.y - ray.y * along.x;
  if (cross === 0) return 1; // side by side, so they never meet
  const start = { x: wall.from.x - from.x, y: wall.from.y - from.y };
  const onRay = (start.x * along.y - start.y * along.x) / cross;
  const onWall = (start.x * ray.y - start.y * ray.x) / cross;
  return onRay >= 0 && onRay <= 1 && onWall >= 0 && onWall <= 1 ? onRay : 1;
}

function middleLine({ x, y, width, height }: ReturnType<typeof wallsOf>[number]): Line {
  return width > height
    ? { from: { x: x - width / 2, y }, to: { x: x + width / 2, y } }
    : { from: { x, y: y - height / 2 }, to: { x, y: y + height / 2 } };
}

/** The lighthouse is round, so use many short lines, and leave its doors open. */
function roundWall(): Line[] {
  const { x, y, radiusX, radiusY, thickness, doors } = LIGHTHOUSE;
  const spot = (angle: number): Point => ({
    x: x + Math.cos(angle) * (radiusX + thickness / 2),
    y: y + Math.sin(angle) * (radiusY + thickness / 2),
  });
  const sorted = [...doors].sort((a, b) => a - b);
  return sorted.flatMap((door, i) => {
    const next = sorted[i + 1] ?? sorted[0]! + Math.PI * 2;
    const start = door + halfDoor(LIGHTHOUSE, door);
    const end = next - halfDoor(LIGHTHOUSE, next);
    const pieces = Math.ceil((end - start) / 0.12);
    const at = (piece: number) => spot(start + ((end - start) * piece) / pieces);
    return Array.from({ length: pieces }, (_, piece) => ({ from: at(piece), to: at(piece + 1) }));
  });
}

/**
 * The outline of what a lantern lights up, for drawing. Rays go out in all
 * directions, and also just past both ends of every wall, where the edge jumps.
 * `into` lets the light run on a little, so you see the wall that stops it.
 */
export function litOutline(from: Point, reach: number, into = 0): Point[] {
  const angles = Array.from({ length: 90 }, (_, i) => (i / 90) * Math.PI * 2 - Math.PI);
  for (const wall of WALLS) {
    for (const end of [wall.from, wall.to]) {
      const dx = end.x - from.x;
      const dy = (end.y - from.y) / FLAT;
      if (Math.hypot(dx, dy) > reach) continue;
      const angle = Math.atan2(dy, dx);
      angles.push(angle - 0.0005, angle + 0.0005);
    }
  }
  return angles
    .sort((a, b) => a - b)
    .map((angle) => {
      const ray = { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach * FLAT };
      const clear = clearPart(from, { x: from.x + ray.x, y: from.y + ray.y });
      const part = Math.min(1, clear + into / reach);
      return { x: from.x + ray.x * part, y: from.y + ray.y * part };
    });
}
