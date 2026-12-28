// The island, what stands on it, and how a bird walks around it.
// The server and the browser both run this file, so they agree on every wall.
import type { Keys } from "./protocol.ts";

export type Point = { x: number; y: number };

export const TICKS_PER_SECOND = 20;
export const STEP_SECONDS = 1 / TICKS_PER_SECOND;
export const WALK_SPEED = 260; // world units per second

export const WORLD = { width: 1600, height: 900 };
export const ISLAND = { x: 800, y: 460, radiusX: 690, radiusY: 360 };

/** Something round. We look at the island at an angle, so circles look flat. */
export type Round = { x: number; y: number; radiusX: number; radiusY: number };
/** Something with straight sides. (x, y) is the middle of its footprint. */
export type Box = { x: number; y: number; width: number; height: number };

export const LIGHTHOUSE: Round = { x: 800, y: 400, radiusX: 80, radiusY: 40 };
export const COTTAGE: Box = { x: 370, y: 350, width: 190, height: 80 };
export const OIL_STORE: Box = { x: 1220, y: 340, width: 140, height: 70 };
export const WALLS: Box[] = [
  { x: 330, y: 600, width: 200, height: 24 },
  { x: 1150, y: 650, width: 24, height: 130 },
  { x: 1237, y: 703, width: 150, height: 24 },
];
export const ROCKS: Round[] = [
  { x: 610, y: 720, radiusX: 48, radiusY: 26 },
  { x: 930, y: 730, radiusX: 62, radiusY: 32 },
  { x: 1330, y: 510, radiusX: 46, radiusY: 25 },
  { x: 560, y: 215, radiusX: 40, radiusY: 22 },
];

const ROUND_THINGS = [LIGHTHOUSE, ...ROCKS];
const BOXES = [COTTAGE, OIL_STORE, ...WALLS];

/** How much ground a bird covers, measured from the point between its feet. */
export const BIRD = { radiusX: 16, radiusY: 8 };

/** Where a bird stands after holding `keys` for `seconds`. */
export function move(from: Point, keys: Keys, seconds: number): Point {
  let dx = Number(keys.right) - Number(keys.left);
  let dy = Number(keys.down) - Number(keys.up);

  // Without this, walking diagonally would be 41% faster than walking straight.
  const length = Math.hypot(dx, dy);
  if (length > 0) {
    dx /= length;
    dy /= length;
  }

  const distance = WALK_SPEED * seconds;
  const wanted = { x: from.x + dx * distance, y: from.y + dy * distance };

  // Getting out of one thing can push a bird into its neighbour, so try twice.
  // If there is still no room, the bird stays where it was.
  const to = pushOut(pushOut(wanted));
  return isFree(to) ? to : { x: from.x, y: from.y };
}

/** True where a bird can stand: on land, and not inside anything. */
export function isFree(point: Point): boolean {
  const nearly = 0.999; // standing exactly against a wall is allowed
  return (
    depth(point, ISLAND) <= 1 / nearly &&
    ROUND_THINGS.every((thing) => depth(point, grown(thing)) >= nearly) &&
    BOXES.every(
      (box) =>
        Math.abs(point.x - box.x) >= (box.width / 2 + BIRD.radiusX) * nearly ||
        Math.abs(point.y - box.y) >= (box.height / 2 + BIRD.radiusY) * nearly,
    )
  );
}

/**
 * Moves a point that is inside something to its edge. Only the part of the step
 * that goes into the wall is lost, so birds slide along walls and do not stick.
 */
function pushOut(point: Point): Point {
  let { x, y } = point;

  for (const thing of ROUND_THINGS) {
    const inside = depth({ x, y }, grown(thing));
    if (inside > 0 && inside < 1) {
      x = thing.x + (x - thing.x) / inside;
      y = thing.y + (y - thing.y) / inside;
    }
  }

  for (const box of BOXES) {
    const overlapX = box.width / 2 + BIRD.radiusX - Math.abs(x - box.x);
    const overlapY = box.height / 2 + BIRD.radiusY - Math.abs(y - box.y);
    if (overlapX <= 0 || overlapY <= 0) continue;
    // Leave by the nearest side.
    if (overlapX < overlapY) x += x < box.x ? -overlapX : overlapX;
    else y += y < box.y ? -overlapY : overlapY;
  }

  // The sea works the other way round: pull the bird back in.
  const fromCentre = depth({ x, y }, ISLAND);
  if (fromCentre > 1) {
    x = ISLAND.x + (x - ISLAND.x) / fromCentre;
    y = ISLAND.y + (y - ISLAND.y) / fromCentre;
  }
  return { x, y };
}

/** 0 at the middle of something round, 1 at its edge, more outside. */
function depth(point: Point, thing: Round): number {
  return Math.hypot((point.x - thing.x) / thing.radiusX, (point.y - thing.y) / thing.radiusY);
}

/** Make the thing bigger by one bird, and the bird itself can be just a point. */
function grown(thing: Round): Round {
  return {
    x: thing.x,
    y: thing.y,
    radiusX: thing.radiusX + BIRD.radiusX,
    radiusY: thing.radiusY + BIRD.radiusY,
  };
}

/** Birds start on an arc below the lighthouse, each in its own place. */
export function startingPlace(bird: number, birds: number): Point {
  const angle = (Math.PI * (bird + 0.5)) / birds;
  return {
    x: LIGHTHOUSE.x - Math.cos(angle) * 320,
    y: LIGHTHOUSE.y + Math.sin(angle) * 220,
  };
}
