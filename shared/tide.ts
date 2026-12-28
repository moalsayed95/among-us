// The tide. It turns every 90 seconds, opening one crossing and closing another.
// Both sides work it out from the tick, so it never has to be sent.
import { CHANNELS, type Channel, type Point } from "./map.ts";
import { TICKS_PER_SECOND } from "./ticks.ts";

export type Tide = "low" | "high";

export const TIDE_TICKS = 90 * TICKS_PER_SECOND;

export function tideAt(tick: number): Tide {
  return Math.floor(tick / TIDE_TICKS) % 2 === 0 ? "low" : "high";
}

export function ticksUntilTurn(tick: number): number {
  return TIDE_TICKS - (tick % TIDE_TICKS);
}

// A little rock on each bank, so that nobody stands with a foot in the water.
const BANK = 10;

/**
 * Null when a bird can stand here, otherwise the nearest way out of the channel:
 * a bank, or the pontoon while it floats.
 */
export function wayOut(point: Point, channel: Channel, tide: Tide): Point | null {
  if (channel.sandy && tide === "low") return null;

  const near = nearestOn(channel.points, point);
  const dx = point.x - near.x;
  const dy = point.y - near.y;
  const distance = Math.hypot(dx, dy);
  const reach = channel.halfWidth + BANK;
  if (distance >= reach) return null;

  const { pontoon } = channel;
  if (pontoon && tide === "high") {
    // How far the bird is from the middle of the pontoon: along it and to its side.
    const [ax, ay] = pontoon.direction;
    const along = (point.x - pontoon.x) * ax + (point.y - pontoon.y) * ay;
    const aside = (point.y - pontoon.y) * ax - (point.x - pontoon.x) * ay;
    const deck = pontoon.halfWidth - BANK;
    if (Math.abs(along) <= reach + BANK) {
      const over = Math.abs(aside) - deck;
      if (over <= 0) return null;
      if (over < reach - distance) {
        const back = Math.sign(aside) * over;
        return { x: point.x + ay * back, y: point.y - ax * back };
      }
    }
  }

  if (distance === 0) return { x: near.x, y: near.y - reach };
  return { x: near.x + (dx / distance) * reach, y: near.y + (dy / distance) * reach };
}

/** True where the water is too deep to stand. */
export function isWater(point: Point, tide: Tide): boolean {
  return CHANNELS.some((channel) => {
    const out = wayOut(point, channel, tide);
    // Standing exactly on the bank is allowed, whatever the rounding says.
    return out !== null && Math.hypot(out.x - point.x, out.y - point.y) > 0.05;
  });
}

function nearestOn(points: Point[], { x, y }: Point): Point {
  let best = points[0]!;
  let shortest = Infinity;
  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1]!;
    const to = points[i]!;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const part = ((x - from.x) * dx + (y - from.y) * dy) / (dx * dx + dy * dy);
    const clamped = Math.max(0, Math.min(1, part));
    const spot = { x: from.x + dx * clamped, y: from.y + dy * clamped };
    const distance = Math.hypot(x - spot.x, y - spot.y);
    if (distance < shortest) {
      shortest = distance;
      best = spot;
    }
  }
  return best;
}
