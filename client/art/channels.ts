// The two channels that the tide fills and empties, and the pontoon in one of them.
import { CHANNELS, type Channel } from "../../shared/map.ts";
import { TICKS_PER_SECOND } from "../../shared/ticks.ts";
import { ticksUntilTurn, TIDE_TICKS, tideAt } from "../../shared/tide.ts";
import { type Brush, dice, ellipse, planks } from "./brush.ts";
import { coastline } from "./ground.ts";

let island: Path2D | null = null;
let tracks: Path2D[] | null = null;

/** 0 at low tide, 1 at high tide. The water starts to move just before the turn. */
export function waterLevel(tick: number): number {
  const seconds = ticksUntilTurn(tick) / TICKS_PER_SECOND;
  const since = TIDE_TICKS / TICKS_PER_SECOND - seconds;
  // How far this tide still is from the other one, from 0 (not at all) to 1.
  const other = Math.max(ease(1 - seconds / 3) * 0.5, ease(1 - since / 2) * 0.5);
  return tideAt(tick) === "low" ? other : 1 - other;
}

function ease(part: number): number {
  const p = Math.max(0, Math.min(1, part));
  return p * p * (3 - 2 * p);
}

export function drawChannels(brush: Brush, tick: number, time: number): void {
  island ??= coastline(44);
  tracks ??= CHANNELS.map(trackOf);
  const level = waterLevel(tick);

  brush.save();
  brush.clip(island);
  brush.lineCap = "round";
  brush.lineJoin = "round";
  CHANNELS.forEach((channel, i) => {
    const track = tracks![i]!;
    const wide = channel.halfWidth * 2;
    const stroke = (width: number, colour: string, down = 0) => {
      brush.save();
      brush.translate(0, down);
      brush.lineWidth = width;
      brush.strokeStyle = colour;
      brush.stroke(track);
      brush.restore();
    };
    stroke(wide + 22, "rgb(58 62 46 / 0.55)");
    stroke(wide + 8, channel.sandy ? "#857a60" : "#55524f");
    // A deep ditch shows the rock of its far bank. Sand lies almost level.
    stroke(wide - 2, channel.sandy ? "#a79a78" : "#2f333a");
    stroke(wide - 14, channel.sandy ? "#b9ab86" : "#1c3a46", channel.sandy ? 2 : 13);
    drawBed(brush, channel);

    if (level > 0.01) {
      brush.save();
      brush.globalAlpha = Math.min(1, level * 1.4);
      const full = (wide - 4) * (0.55 + 0.45 * level);
      stroke(full, "#4f9a9f");
      stroke(full - 12, "#2a7683", 2);
      stroke(full * 0.52, "#1d5f70", 3);
      brush.setLineDash([26, 58, 12, 74]);
      brush.lineDashOffset = -time * 26;
      stroke(3, "rgb(224 244 240 / 0.55)", -wide * 0.18);
      brush.lineDashOffset = -time * 19 + 60;
      stroke(2.4, "rgb(224 244 240 / 0.45)", wide * 0.2);
      brush.setLineDash([]);
      brush.restore();
    }
    if (channel.pontoon) drawPontoon(brush, channel.pontoon, channel.halfWidth, level, time);
  });
  brush.restore();
}

function trackOf({ points }: Channel): Path2D {
  // Straight lines with round corners: exactly the shape that `wayOut` uses.
  const track = new Path2D();
  for (const { x, y } of points) track.lineTo(x, y);
  return track;
}

/** Ripples and weed on the bottom, seen when the water is gone. */
function drawBed(brush: Brush, { points, halfWidth, sandy }: Channel): void {
  const roll = dice(Math.round(points[0]!.x));
  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1]!;
    const to = points[i]!;
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    for (let at = 12; at < length; at += sandy ? 26 : 34) {
      const side = roll(-0.55, 0.55) * halfWidth;
      const x = from.x + ((to.x - from.x) * at) / length + side;
      const y = from.y + ((to.y - from.y) * at) / length + roll(-8, 8);
      if (sandy) {
        brush.strokeStyle = "rgb(104 90 62 / 0.4)";
        brush.lineWidth = 2;
        brush.beginPath();
        brush.moveTo(x - 15, y);
        brush.quadraticCurveTo(x, y - 7, x + 15, y);
        brush.stroke();
        if (i % 2 && at % 3 < 1) ellipse(brush, x + 9, y + 7, 3.4, 2.4, "#e9ddc0");
      } else {
        ellipse(brush, x, y + 12, roll(5, 12), roll(3, 6), "#49484c");
      }
    }
  }
}

function drawPontoon(
  brush: Brush,
  { x, y, halfWidth, direction }: NonNullable<Channel["pontoon"]>,
  reach: number,
  level: number,
  time: number,
): void {
  // It rides on the water: level with the banks when high, deep down when low.
  const sunk = (1 - level) * 20;
  const bob = Math.sin(time * 1.7) * 1.6 * level;
  const long = reach * 2 + 34 - sunk * 1.9;
  brush.save();
  brush.translate(x, y + sunk + bob);
  brush.rotate(Math.atan2(direction[1], direction[0]) + (1 - level) * 0.09);
  brush.fillStyle = "rgb(6 20 30 / 0.45)";
  brush.fillRect(-long / 2 + 4, -halfWidth + 8, long, halfWidth * 2);
  for (const end of [-1, 1]) {
    for (const side of [-1, 1]) {
      ellipse(brush, end * long * 0.36, side * halfWidth, 15, 9, "#6b4a2c");
      ellipse(brush, end * long * 0.36, side * halfWidth - 2, 12, 6, "#8f6840");
    }
  }
  planks(brush, -long / 2, -halfWidth, long, halfWidth * 2, ["#a58a63", "#b0956d", "#997f5a"], 17, "y", 9);
  brush.fillStyle = `rgb(12 26 40 / ${(1 - level) * 0.55})`;
  brush.fillRect(-long / 2, -halfWidth, long, halfWidth * 2);
  brush.restore();
}
