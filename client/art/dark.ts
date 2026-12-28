// The dark around your own light. It only looks like a secret: whatever is out
// there was never sent to this browser, so lifting the dark shows an empty island.
import { FLAT, litOutline } from "../../shared/light.ts";
import type { Point } from "../../shared/map.ts";
import type { Brush } from "./brush.ts";
import type { View } from "./weather.ts";

// Like the night, this is a small picture that covers a big one. Making it bigger
// blurs it, which is just how the edge of a light should look.
const SMALL = 1 / 6;
/** Far enough into a wall to see its face. */
const INTO_WALLS = 60;
const DARK = "#1d2944";

let darkBrush: Brush | null = null;

export function drawDark(brush: Brush, view: View, from: Point, reach: number): void {
  darkBrush ??= document.createElement("canvas").getContext("2d")!;
  const dark = darkBrush;
  const width = Math.ceil(view.width * SMALL);
  const height = Math.ceil(view.height * SMALL);
  if (dark.canvas.width !== width || dark.canvas.height !== height) {
    dark.canvas.width = width;
    dark.canvas.height = height;
  }
  dark.setTransform(1, 0, 0, 1, 0, 0);
  dark.globalCompositeOperation = "source-over";
  dark.fillStyle = DARK;
  dark.fillRect(0, 0, width, height);

  // Around you, flattened: a circle of light with the shape that the walls leave.
  dark.setTransform(SMALL, 0, 0, SMALL * FLAT, (from.x - view.left) * SMALL, (from.y - view.top) * SMALL);
  dark.globalCompositeOperation = "lighter";
  const light = dark.createRadialGradient(0, 0, 0, 0, 0, reach);
  light.addColorStop(0, "#fff");
  light.addColorStop(0.72, "#fff");
  light.addColorStop(1, "#000");
  dark.fillStyle = light;
  dark.beginPath();
  for (const { x, y } of litOutline(from, reach, INTO_WALLS)) dark.lineTo(x - from.x, (y - from.y) / FLAT);
  dark.fill();

  brush.save();
  brush.globalCompositeOperation = "multiply";
  brush.drawImage(dark.canvas, view.left, view.top, view.width, view.height);
  brush.restore();
}

/** 1 inside the light, fading to 0 at its edge. Names use it, because they are drawn on top. */
export function lightAt(from: Point, to: Point, reach: number): number {
  const distance = Math.hypot(to.x - from.x, (to.y - from.y) / FLAT);
  return Math.max(0, Math.min(1, (reach - distance) / (reach * 0.12)));
}
