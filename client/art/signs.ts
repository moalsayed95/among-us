// Marks that only you see: where your jobs are, and which way to walk.
import type { Point } from "../../shared/map.ts";
import { type Brush, ellipse, FOAM, FONT, INK, LAMP, RED, shape } from "./brush.ts";
import type { View } from "./weather.ts";

/** `alarm` is for an emergency. Everything else is a job. */
export type Spot = Point & { label: string; alarm?: true };

/** A ring on the floor and a small flame above it. */
export function drawSpots(brush: Brush, spots: Spot[], you: Point | undefined, time: number): void {
  for (const { x, y, alarm } of spots) {
    const beat = (time * 0.7) % 1;
    brush.strokeStyle = `rgb(${alarm ? "240 84 76" : "255 200 61"} / ${0.9 * (1 - beat)})`;
    brush.lineWidth = 3;
    brush.beginPath();
    brush.ellipse(x, y, 16 + beat * 26, 8 + beat * 13, 0, 0, Math.PI * 2);
    brush.stroke();
    // Once you are there, the flame would only hide your own face.
    if (you && Math.hypot(you.x - x, you.y - y) < 60) continue;
    if (!alarm) flame(brush, x, y - 62 + Math.sin(time * 3) * 4, 1);
  }
}

/** For every job off the screen, an arrow around you that points to it. */
export function drawArrows(brush: Brush, spots: Spot[], you: Point, view: View): void {
  const middle = { x: view.left + view.width / 2, y: view.top + view.height / 2 };
  // Close enough to stay clear of the panels in the corners.
  const reach = { x: Math.min(350, view.width / 2 - 70), y: Math.min(235, view.height / 2 - 90) };
  // Two jobs in one room need one arrow.
  const places = new Map(spots.map((spot) => [spot.label, spot]));
  for (const { x, y, label, alarm } of places.values()) {
    const seen =
      Math.abs(x - middle.x) < view.width / 2 - 20 && Math.abs(y - middle.y) < view.height / 2 - 20;
    if (seen) continue;
    const angle = Math.atan2(y - you.y, x - you.x);
    const ax = middle.x + Math.cos(angle) * reach.x;
    const ay = middle.y + Math.sin(angle) * reach.y;
    brush.save();
    brush.translate(ax, ay);
    ellipse(brush, 0, 0, 21, 21, alarm ? RED : INK);
    if (alarm) exclamation(brush);
    else flame(brush, 0, 3, 0.8);
    brush.rotate(angle);
    shape(brush, [27, -9, 40, 0, 27, 9], alarm ? RED : LAMP);
    brush.restore();
    brush.font = `800 15px ${FONT}`;
    brush.textAlign = "center";
    brush.lineWidth = 4;
    brush.strokeStyle = INK;
    brush.fillStyle = FOAM;
    brush.strokeText(label, ax, ay + 38);
    brush.fillText(label, ax, ay + 38);
  }
}

/** Little sparks around a bird that is working. Drawn from between its feet. */
export function drawSparks(brush: Brush, time: number): void {
  for (let i = 0; i < 6; i++) {
    const life = (time * 1.3 + i / 6) % 1;
    const side = Math.sin(i * 2.4) * (12 + life * 22);
    ellipse(brush, side, -18 - life * 34, 3 * (1 - life) + 0.6, 3 * (1 - life) + 0.6, `rgb(255 214 120 / ${1 - life})`);
  }
}

function exclamation(brush: Brush): void {
  shape(brush, [-4, -12, 4, -12, 2.5, 4, -2.5, 4], FOAM);
  ellipse(brush, 0, 9, 3.2, 3.2, FOAM);
}

function flame(brush: Brush, x: number, y: number, size: number): void {
  brush.save();
  brush.translate(x, y);
  brush.scale(size, size);
  const drop = new Path2D("M0 -17C9 -6 11 -1 11 4a11 11 0 0 1-22 0c0-5 3-8 5-11 1 3 3 4 4 4 1-5 0-9 2-14z");
  brush.lineWidth = 5;
  brush.strokeStyle = INK;
  brush.stroke(drop);
  brush.fillStyle = "#f0701a";
  brush.fill(drop);
  ellipse(brush, 0, 6, 5, 6, LAMP);
  brush.restore();
}
