// How a bird walks around the island. The island itself is in map.ts.
// The server and the browser both run this file, so they agree on every wall.
import {
  BELL,
  BOX_PROPS,
  type Box,
  CHANNELS,
  COVES,
  doorPosts,
  halfDoor,
  ISLAND,
  LIGHTHOUSE,
  type Point,
  type Ring,
  ROOMS,
  ROUND_PROPS,
  type Round,
  TIDE_POOLS,
  wallsOf,
} from "./map.ts";
import type { Keys } from "./protocol.ts";
import { STEP_SECONDS, TICKS_PER_SECOND } from "./ticks.ts";
import { isWater, type Tide, wayOut } from "./tide.ts";

export type { Point };

export { STEP_SECONDS, TICKS_PER_SECOND };
export const WALK_SPEED = 260; // world units per second

const ROUND_THINGS: Round[] = [
  ...ROUND_PROPS,
  ...COVES,
  ...TIDE_POOLS,
  ...doorPosts(LIGHTHOUSE),
];
const BOXES: Box[] = [...BOX_PROPS, ...ROOMS.flatMap(wallsOf)];

/** How much ground a bird covers, measured from the point between its feet. */
export const BIRD = { radiusX: 16, radiusY: 8 };

/** Where a bird stands after holding `keys` for `seconds`. */
export function move(from: Point, keys: Keys, seconds: number, tide: Tide): Point {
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
  const to = pushOut(pushOut(wanted, tide), tide);
  return isFree(to, tide) ? to : { x: from.x, y: from.y };
}

/** True where a bird can stand: on land, and not inside anything. */
export function isFree(point: Point, tide: Tide): boolean {
  const nearly = 0.999; // standing exactly against a wall is allowed
  return (
    depth(point, ISLAND) <= 1 / nearly &&
    !insideRing(point, LIGHTHOUSE, nearly) &&
    !isWater(point, tide) &&
    ROUND_THINGS.every((thing) => depth(point, grown(thing)) >= nearly) &&
    BOXES.every(
      (box) =>
        Math.abs(point.x - box.x) >= (box.width / 2 + BIRD.radiusX) * nearly ||
        Math.abs(point.y - box.y) >= (box.height / 2 + BIRD.radiusY) * nearly,
    )
  );
}

const WALLS: Box[] = ROOMS.flatMap(wallsOf);

/** True when a wall stands between two birds. Furniture is low enough to reach over. */
export function wallBetween(from: Point, to: Point): boolean {
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 8);
  for (let i = 1; i < steps; i++) {
    const x = from.x + ((to.x - from.x) * i) / steps;
    const y = from.y + ((to.y - from.y) * i) / steps;
    if (insideRing({ x, y }, LIGHTHOUSE, 0.999)) return true;
    const inWall = (wall: Box) =>
      Math.abs(x - wall.x) < wall.width / 2 && Math.abs(y - wall.y) < wall.height / 2;
    if (WALLS.some(inWall)) return true;
  }
  return false;
}

/**
 * Moves a point that is inside something to its edge. Only the part of the step
 * that goes into the wall is lost, so birds slide along walls and do not stick.
 */
function pushOut(point: Point, tide: Tide): Point {
  let { x, y } = point;

  for (const thing of ROUND_THINGS) {
    const inside = depth({ x, y }, grown(thing));
    if (inside > 0 && inside < 1) {
      x = thing.x + (x - thing.x) / inside;
      y = thing.y + (y - thing.y) / inside;
    }
  }

  for (const channel of CHANNELS) ({ x, y } = wayOut({ x, y }, channel, tide) ?? { x, y });

  if (insideRing({ x, y }, LIGHTHOUSE)) {
    const { inner, outer } = edges(LIGHTHOUSE);
    const past = depth({ x, y }, inner);
    const before = depth({ x, y }, outer);
    // Leave by the nearest side: back into the room, or out onto the grass.
    const edge = past - 1 < 1 - before ? past : before;
    x = LIGHTHOUSE.x + (x - LIGHTHOUSE.x) / edge;
    y = LIGHTHOUSE.y + (y - LIGHTHOUSE.y) / edge;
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

/**
 * The nearest free spot. When the tide turns, whatever is in the way of the
 * water gets washed here.
 */
export function ashore(point: Point, tide: Tide): Point {
  for (let away = 0; away < 600; away += 6) {
    for (let turn = 0; turn < 32; turn++) {
      const angle = (turn / 32) * Math.PI * 2;
      const spot = { x: point.x + Math.cos(angle) * away, y: point.y + Math.sin(angle) * away };
      if (isFree(spot, tide)) return spot;
    }
  }
  return point;
}

/** The two lines a bird cannot cross: just inside a round wall, and just outside. */
function edges({ x, y, radiusX, radiusY, thickness }: Ring) {
  return {
    inner: { x, y, radiusX: radiusX - BIRD.radiusX, radiusY: radiusY - BIRD.radiusY },
    outer: grown({ x, y, radiusX: radiusX + thickness, radiusY: radiusY + thickness }),
  };
}

/** True inside the stone of a round wall. Its doors do not count. */
function insideRing(point: Point, ring: Ring, nearly = 1): boolean {
  const { inner, outer } = edges(ring);
  if (depth(point, inner) <= 1 / nearly || depth(point, outer) >= nearly) return false;
  const angle = Math.atan2((point.y - ring.y) / ring.radiusY, (point.x - ring.x) / ring.radiusX);
  return !ring.doors.some((door) => {
    const away = Math.abs(Math.atan2(Math.sin(angle - door), Math.cos(angle - door)));
    return away < halfDoor(ring, door);
  });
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

/** Birds start on an arc below the storm bell, each in its own place. */
export function startingPlace(bird: number, birds: number): Point {
  const angle = (Math.PI * (bird + 0.5)) / birds;
  return {
    x: BELL.x - Math.cos(angle) * 230,
    y: BELL.y + Math.sin(angle) * 130,
  };
}
