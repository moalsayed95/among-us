// Small drawing helpers that every picture on the island is made of.
import type { Point } from "../../shared/map.ts";

export type Brush = CanvasRenderingContext2D;

// The same values as in style.css, for text that is painted instead of written.
export const FONT = "Figtree, system-ui, sans-serif";
export const DISPLAY = "'Bagel Fat One', 'Arial Rounded MT Bold', sans-serif";
export const INK = "#08261e";
export const FOAM = "#f1f8f3";
export const LAMP = "#ffc83d";
export const VIOLET = "#bca8f7";
export const RED = "#cf3f3a";

/** Random numbers that come out the same every time, so grass never flickers. */
export function dice(seed: number): (from?: number, to?: number) => number {
  let state = seed;
  return (from = 0, to = 1) => {
    state = (state * 48271) % 2147483647;
    return from + (state / 2147483647) * (to - from);
  };
}

export function ellipse(
  brush: Brush,
  x: number,
  y: number,
  radiusX: number,
  radiusY: number,
  fill: string | CanvasGradient,
): void {
  brush.fillStyle = fill;
  brush.beginPath();
  brush.ellipse(x, y, Math.max(0, radiusX), Math.max(0, radiusY), 0, 0, Math.PI * 2);
  brush.fill();
}

export function box(
  brush: Brush,
  x: number,
  y: number,
  width: number,
  height: number,
  fill: string | CanvasGradient,
  corner = 0,
): void {
  brush.fillStyle = fill;
  brush.beginPath();
  brush.roundRect(x, y, width, height, corner);
  brush.fill();
}

/** A closed shape, from a flat list: x1, y1, x2, y2, and so on. */
export function shape(brush: Brush, numbers: number[], fill: string | CanvasGradient): void {
  brush.fillStyle = fill;
  brush.beginPath();
  for (let i = 0; i < numbers.length; i += 2) brush.lineTo(numbers[i]!, numbers[i + 1]!);
  brush.closePath();
  brush.fill();
}

/** A line through a flat list of points. */
export function line(brush: Brush, numbers: number[], colour: string, width: number): void {
  brush.strokeStyle = colour;
  brush.lineWidth = width;
  brush.beginPath();
  for (let i = 0; i < numbers.length; i += 2) brush.lineTo(numbers[i]!, numbers[i + 1]!);
  brush.stroke();
}

/** A smooth closed outline that passes near every point. */
export function outline(points: Point[]): Path2D {
  const path = new Path2D();
  const between = (a: Point, b: Point) => [(a.x + b.x) / 2, (a.y + b.y) / 2] as const;
  path.moveTo(...between(points.at(-1)!, points[0]!));
  points.forEach((point, i) => {
    path.quadraticCurveTo(point.x, point.y, ...between(point, points[(i + 1) % points.length]!));
  });
  path.closePath();
  return path;
}

/** A round shape with an uneven edge, for moss, sand and puddles. */
export function blob(x: number, y: number, radiusX: number, radiusY: number, seed: number): Path2D {
  const roll = dice(seed);
  const points: Point[] = [];
  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * Math.PI * 2;
    const reach = roll(0.82, 1.14);
    points.push({ x: x + Math.cos(angle) * radiusX * reach, y: y + Math.sin(angle) * radiusY * reach });
  }
  return outline(points);
}

/** Left-to-right shading that makes something flat look like a cylinder. */
export function roundedShade(
  brush: Brush,
  left: number,
  right: number,
  dark: string,
  light: string,
): CanvasGradient {
  const shade = brush.createLinearGradient(left, 0, right, 0);
  shade.addColorStop(0, dark);
  shade.addColorStop(0.32, light);
  shade.addColorStop(1, dark);
  return shade;
}

export function fade(
  brush: Brush,
  y1: number,
  y2: number,
  from: string,
  to: string,
): CanvasGradient {
  const shade = brush.createLinearGradient(0, y1, 0, y2);
  shade.addColorStop(0, from);
  shade.addColorStop(1, to);
  return shade;
}

/** Rows of uneven stones or bricks inside a rectangle. */
export function masonry(
  brush: Brush,
  x: number,
  y: number,
  width: number,
  height: number,
  colours: string[],
  mortar: string,
  stone: { width: number; height: number },
  seed: number,
): void {
  const roll = dice(seed);
  brush.save();
  brush.beginPath();
  brush.rect(x, y, width, height);
  brush.clip();
  brush.fillStyle = mortar;
  brush.fillRect(x, y, width, height);
  for (let row = 0; row * stone.height < height; row++) {
    let at = x - (row % 2 ? stone.width * 0.5 : 0) - roll(0, 4);
    while (at < x + width) {
      const wide = stone.width * roll(0.8, 1.25);
      const top = y + row * stone.height;
      const colour = colours[Math.floor(roll(0, colours.length - 0.001))]!;
      box(brush, at + 1, top + 1, wide - 2, stone.height - 2, colour, 2.5);
      box(brush, at + 2, top + 1.5, wide - 5, 1.6, "rgb(255 255 255 / 0.16)");
      at += wide;
    }
  }
  brush.restore();
}

/** Boards side by side. `along` is the direction the wood runs. */
export function planks(
  brush: Brush,
  x: number,
  y: number,
  width: number,
  height: number,
  colours: string[],
  board: number,
  along: "x" | "y",
  seed: number,
): void {
  const roll = dice(seed);
  brush.save();
  brush.beginPath();
  brush.rect(x, y, width, height);
  brush.clip();
  const across = along === "x" ? height : width;
  const length = along === "x" ? width : height;
  // Work as if every board runs along x, and swap the two when it does not.
  const put = (a: number, b: number, long: number, wide: number, fill: string) =>
    along === "x"
      ? box(brush, x + a, y + b, long, wide, fill)
      : box(brush, x + b, y + a, wide, long, fill);
  for (let b = 0; b < across; b += board) {
    let a = -roll(0, 120);
    while (a < length) {
      const long = roll(110, 220);
      put(a, b, long, board, colours[Math.floor(roll(0, colours.length - 0.001))]!);
      for (let i = 0; i < 3; i++) {
        put(a + roll(0, long * 0.6), b + roll(3, board - 3), roll(20, 70), 1, "rgb(0 0 0 / 0.10)");
      }
      put(a, b, 1.6, board, "rgb(0 0 0 / 0.38)");
      put(a + 5, b + board / 2, 2, 2, "rgb(0 0 0 / 0.35)");
      a += long;
    }
    put(0, b, length, 1.6, "rgb(0 0 0 / 0.35)");
    put(0, b + 1.6, length, 1.2, "rgb(255 255 255 / 0.09)");
  }
  brush.restore();
}
