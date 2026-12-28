// The island and how a bird walks on it. Only the server runs `move` for now.
// It lives in shared/ because in chapter 3 the browser runs the same code.
import type { Keys } from "./protocol.ts";

export type Point = { x: number; y: number };

export const TICKS_PER_SECOND = 20;
export const WALK_SPEED = 260; // world units per second

export const WORLD = { width: 1600, height: 900 };
export const ISLAND = { x: 800, y: 460, radiusX: 690, radiusY: 360 };
export const LIGHTHOUSE = { x: 800, y: 400, radius: 80 };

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
  return keepOnLand({ x: from.x + dx * distance, y: from.y + dy * distance });
}

function keepOnLand(point: Point): Point {
  let { x, y } = point;

  // The lighthouse is solid: push the bird out to its wall.
  const fromTower = Math.hypot(x - LIGHTHOUSE.x, y - LIGHTHOUSE.y);
  if (fromTower > 0 && fromTower < LIGHTHOUSE.radius) {
    const push = LIGHTHOUSE.radius / fromTower;
    x = LIGHTHOUSE.x + (x - LIGHTHOUSE.x) * push;
    y = LIGHTHOUSE.y + (y - LIGHTHOUSE.y) * push;
  }

  // The sea is not walkable: pull the bird back to the shore.
  const fromCentre = Math.hypot(
    (x - ISLAND.x) / ISLAND.radiusX,
    (y - ISLAND.y) / ISLAND.radiusY,
  );
  if (fromCentre > 1) {
    x = ISLAND.x + (x - ISLAND.x) / fromCentre;
    y = ISLAND.y + (y - ISLAND.y) / fromCentre;
  }

  return { x, y };
}

/** Birds start on an arc below the lighthouse, each in its own place. */
export function startingPlace(bird: number, birds: number): Point {
  const angle = (Math.PI * (bird + 0.5)) / birds;
  return {
    x: LIGHTHOUSE.x - Math.cos(angle) * 320,
    y: LIGHTHOUSE.y + Math.sin(angle) * 220,
  };
}
