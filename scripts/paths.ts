// Finding the way: a map of squares, and for each goal the distance from every
// square to it. A bird then only has to step to a lower number.
import { type Point, WORLD } from "../shared/map.ts";
import type { Tide } from "../shared/tide.ts";
import { isFree as isReallyFree } from "../shared/world.ts";

const SIZE = 32;
const COLUMNS = Math.ceil(WORLD.width / SIZE);
const ROWS = Math.ceil(WORLD.height / SIZE);
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

const middleOf = (square: number): Point => ({
  x: ((square % COLUMNS) + 0.5) * SIZE,
  y: (Math.floor(square / COLUMNS) + 0.5) * SIZE,
});
const squareAt = ({ x, y }: Point): number =>
  Math.floor(y / SIZE) * COLUMNS + Math.floor(x / SIZE);

// Birds ask this thousands of times a second, and the answer hardly changes over
// a few units. So remember it: 0 is not asked yet, 1 is free, 2 is not.
const FINE = 8;
const FINE_COLUMNS = WORLD.width / FINE;
const answers = {
  low: new Uint8Array(FINE_COLUMNS * (WORLD.height / FINE)),
  high: new Uint8Array(FINE_COLUMNS * (WORLD.height / FINE)),
};

function isFree(point: Point, tide: Tide): boolean {
  const column = Math.floor(point.x / FINE);
  const row = Math.floor(point.y / FINE);
  const at = row * FINE_COLUMNS + column;
  const middle = { x: (column + 0.5) * FINE, y: (row + 0.5) * FINE };
  answers[tide][at] ||= isReallyFree(middle, tide) ? 1 : 2;
  return answers[tide][at] === 1;
}

/** True when a bird can walk from one point to the other in a straight line. */
export function isClear(from: Point, to: Point, tide: Tide): boolean {
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 8);
  for (let i = 1; i <= steps; i++) {
    const part = i / steps;
    if (!isFree({ x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part }, tide)) {
      return false;
    }
  }
  return true;
}

const maps = new Map<string, Float64Array>();

/** Spread out from the goal like a drop of ink. */
function distancesTo(goal: Point, tide: Tide): Float64Array {
  const key = `${tide} ${Math.round(goal.x)} ${Math.round(goal.y)}`;
  const known = maps.get(key);
  if (known) return known;

  const distances = new Float64Array(COLUMNS * ROWS).fill(Infinity);
  let edge: number[] = [];
  for (let square = 0; square < distances.length; square++) {
    const middle = middleOf(square);
    const away = Math.hypot(middle.x - goal.x, middle.y - goal.y);
    if (away > SIZE * 1.6 || !isFree(middle, tide) || !isClear(middle, goal, tide)) continue;
    distances[square] = away;
    edge.push(square);
  }
  while (edge.length > 0) {
    const next: number[] = [];
    for (const square of edge) {
      const column = square % COLUMNS;
      for (const [dx, dy] of AROUND) {
        if (column + dx < 0 || column + dx >= COLUMNS) continue;
        const other = square + dx + dy * COLUMNS;
        const distance = distances[square]! + Math.hypot(dx, dy) * SIZE;
        if (!(distance < distances[other]!)) continue;
        if (!isClear(middleOf(square), middleOf(other), tide)) continue;
        distances[other] = distance;
        next.push(other);
      }
    }
    edge = next;
  }
  // Lanterns lie anywhere, so do not keep a map for every spot there ever was.
  if (maps.size > 200) maps.clear();
  maps.set(key, distances);
  return distances;
}

/** The point to walk to now, on the way to the goal. */
export function nextPoint(from: Point, goal: Point, tide: Tide): Point {
  if (isClear(from, goal, tide)) return goal;
  const distances = distancesTo(goal, tide);
  const here = squareAt(from);
  let best = goal;
  let shortest = Infinity;
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      const square = here + dx + dy * COLUMNS;
      const distance = distances[square];
      if (distance === undefined || distance === Infinity) continue;
      const middle = middleOf(square);
      const total = distance + Math.hypot(middle.x - from.x, middle.y - from.y);
      if (total >= shortest || Math.hypot(dx, dy) === 0) continue;
      if (!isClear(from, middle, tide)) continue;
      shortest = total;
      best = middle;
    }
  }
  return best;
}
