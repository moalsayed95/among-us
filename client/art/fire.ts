// A false light: driftwood in an iron basket, burning in the Wreckers' colour.
import type { Point } from "../../shared/map.ts";
import { type Brush, ellipse, INK, line, VIOLET } from "./brush.ts";

export function drawFire(brush: Brush, { x, y }: Point, time: number, isBurning: boolean): void {
  brush.save();
  brush.translate(x, y - 22); // behind the place where a bird stands
  ellipse(brush, 0, 4, 40, 15, "rgb(8 20 30 / 0.45)");
  brush.lineCap = "round";
  for (const [foot, top] of [[-26, 8], [26, -8], [0, 0]] as const) {
    line(brush, [foot, 4, top, -52], INK, 11);
    line(brush, [foot, 4, top, -52], "#5a4634", 6);
  }
  const basket = new Path2D("M-26 -62H26L17 -38H-17Z");
  brush.lineJoin = "round";
  brush.lineWidth = 6;
  brush.strokeStyle = INK;
  brush.stroke(basket);
  brush.fillStyle = "#39434a";
  brush.fill(basket);
  if (isBurning) {
    for (const [side, size, colour] of [[-9, 0.85, "#7f5fe0"], [10, 0.95, "#7f5fe0"], [0, 1.25, VIOLET], [0, 0.65, "#fff"]] as const) {
      const sway = Math.sin(time * 8 + side) * 4;
      const tall = (46 + Math.sin(time * 11 + side * 2) * 6) * size;
      brush.fillStyle = colour;
      brush.beginPath();
      brush.moveTo(side - 15 * size, -60);
      brush.quadraticCurveTo(side - 14 * size, -60 - tall * 0.5, side + sway, -60 - tall);
      brush.quadraticCurveTo(side + 14 * size, -60 - tall * 0.5, side + 15 * size, -60);
      brush.fill();
    }
  } else {
    for (let i = 0; i < 4; i++) {
      const life = (time * 0.35 + i / 4) % 1;
      ellipse(brush, Math.sin(time + i * 2) * 8, -66 - life * 60, 7 + life * 12, 6 + life * 9, `rgb(200 208 214 / ${0.35 * (1 - life)})`);
    }
  }
  brush.restore();
}

/** Its glow is meant to be seen from the sea, so it shines through the dark. */
export function drawFireGlow(brush: Brush, { x, y }: Point, time: number): void {
  const radius = 230 + Math.sin(time * 6) * 8;
  brush.save();
  brush.globalCompositeOperation = "screen";
  brush.translate(x, y - 85);
  const glow = brush.createRadialGradient(0, 0, 6, 0, 0, radius);
  glow.addColorStop(0, "rgb(188 168 247 / 0.7)");
  glow.addColorStop(0.3, "rgb(140 110 240 / 0.28)");
  glow.addColorStop(1, "rgb(120 90 220 / 0)");
  brush.fillStyle = glow;
  brush.fillRect(-radius, -radius, radius * 2, radius * 2);
  brush.restore();
}
