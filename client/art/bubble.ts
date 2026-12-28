// What a bird says, in a bubble above its head.
import type { Point } from "../../shared/map.ts";
import { box, type Brush, FONT, shape } from "./brush.ts";

const LINE = 20;
const MOST_LINES = 3;

export function drawBubble(brush: Brush, { x, y }: Point, text: string): void {
  brush.font = `700 15px ${FONT}`;
  brush.textAlign = "center";
  const lines = wrap(brush, text, 190);
  const width = Math.max(...lines.map((line) => brush.measureText(line).width)) + 24;
  const height = lines.length * LINE + 14;
  const top = y - 104 - height;
  shape(brush, [x - 9, top + height - 2, x + 9, top + height - 2, x, top + height + 12], "#f4f1de");
  box(brush, x - width / 2, top, width, height, "#f4f1de", 12);
  brush.fillStyle = "#12232a";
  lines.forEach((line, i) => brush.fillText(line, x, top + 22 + i * LINE));
}

function wrap(brush: Brush, text: string, width: number): string[] {
  const lines = [""];
  for (const word of text.split(" ")) {
    const longer = `${lines.at(-1)} ${word}`.trim();
    if (brush.measureText(longer).width <= width || lines.at(-1) === "") lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  if (lines.length <= MOST_LINES) return lines;
  return [...lines.slice(0, MOST_LINES - 1), `${lines[MOST_LINES - 1]}…`];
}
