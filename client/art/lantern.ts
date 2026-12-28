// The lantern a bird drops when it is dragged under, and the splash.
import type { Lantern } from "../../shared/protocol.ts";
import { coatOf } from "./bird.ts";
import { type Brush, blob, ellipse, line } from "./brush.ts";
import { lantern as drawSmallLantern } from "./props.ts";

const firstSeen = new Map<string, number>();

/** Seconds since this lantern fell, or a very long time if you did not see it fall. */
export function ageOf({ id }: Lantern, time: number, sawItFall: boolean): number {
  if (!firstSeen.has(id)) firstSeen.set(id, sawItFall ? time : -Infinity);
  return time - firstSeen.get(id)!;
}

export function forgetLanterns(present: Lantern[]): void {
  for (const id of firstSeen.keys()) {
    if (!present.some((lantern) => lantern.id === id)) firstSeen.delete(id);
  }
}

export function drawLantern(brush: Brush, { x, y, bird }: Lantern, age: number): void {
  brush.save();
  brush.translate(x, y);
  brush.lineCap = "round";
  // A puddle where nobody would expect one.
  brush.fillStyle = "rgb(20 62 82 / 0.7)";
  brush.fill(blob(0, 4, 46, 20, 12));
  brush.fillStyle = "rgb(112 176 188 / 0.45)";
  brush.fill(blob(-6, 1, 24, 8, 5));

  // The scarf shows whose lantern it was.
  line(brush, [-6, 4, -20, 9, -31, 5], "#141a2c", 10);
  line(brush, [-6, 4, -20, 9, -31, 5], coatOf(bird), 6.5);
  brush.save();
  brush.translate(10, -6);
  brush.rotate(1.25);
  drawSmallLantern(brush, 0, 0, 1.7);
  brush.restore();

  if (age < 0.9) {
    const grow = age / 0.9;
    for (let ring = 0; ring < 3; ring++) {
      const size = Math.max(0, grow - ring * 0.14);
      brush.strokeStyle = `rgb(206 238 242 / ${0.9 * (1 - grow)})`;
      brush.lineWidth = 5 - ring;
      brush.beginPath();
      brush.ellipse(0, 0, 92 * size, 46 * size, 0, 0, Math.PI * 2);
      brush.stroke();
    }
    for (let i = 0; i < 14; i++) {
      const side = Math.cos(i * 2.399) * 74 * grow;
      const up = Math.sin(grow * Math.PI) * (46 + (i % 5) * 17);
      ellipse(brush, side, -up, 5.5 * (1 - grow) + 1, 7 * (1 - grow) + 1, "#a9dbe2");
    }
  }
  brush.restore();
}
