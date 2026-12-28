// Walls, cut open like a doll's house: the back wall of a room is tall and shows
// what hangs on it, the others are low so that they never hide a player.
import { type Box, LIGHTHOUSE, type Room, type RoomStyle, type Side } from "../../shared/map.ts";
import { type Brush, box, ellipse, fade, line, masonry, planks, shape } from "./brush.ts";
import { lantern } from "./props.ts";

export const TALL = 72;
const LOW = 20;
const STONE = ["#a39d97", "#b1aba3", "#938e8b", "#aaa59e"];
const COPING = ["#c9c3b8", "#bdb7ad", "#d2ccc0"];

export function drawWall(brush: Brush, wall: Box & { side: Side }, room: Room): void {
  const { x, y, width, height, side } = wall;
  const left = x - width / 2;
  const foot = y + height / 2;
  const up = side === "north" ? TALL : LOW;
  const seed = Math.round(x + y);

  if (side === "north") {
    FACES[room.style](brush, left, foot - up, width, up, seed);
    decorate(brush, room, left, left + width, foot);
    box(brush, left, foot - 7, width, 7, "rgb(0 0 0 / 0.28)");
    box(brush, left, foot - up, width, 16, fade(brush, foot - up, foot - up + 16, "rgb(0 0 0 / 0.4)", "rgb(0 0 0 / 0)"));
  } else {
    masonry(brush, left, foot - up, width, up, STONE, "#4d4a50", { width: 26, height: 10 }, seed);
    box(brush, left, foot - up, width, up, fade(brush, foot - up, foot, "rgb(0 0 0 / 0)", "rgb(0 0 0 / 0.35)"));
  }
  const flat = width > height;
  masonry(brush, left, foot - up - height, width, height, COPING, "#6d6860", flat ? { width: 40, height } : { width, height: 26 }, seed + 1);
  box(brush, left, foot - up - height, width, 2, "rgb(255 255 255 / 0.4)");
  box(brush, left, foot - up - 2, width, 3, "rgb(0 0 0 / 0.3)");
}

type Face = (brush: Brush, x: number, y: number, width: number, height: number, seed: number) => void;

const FACES: Record<RoomStyle, Face> = {
  cottage(brush, x, y, width, height, seed) {
    box(brush, x, y, width, height, fade(brush, y, y + height, "#dccfae", "#cdbf9d"));
    planks(brush, x, y + height - 28, width, 28, ["#6f8f86", "#789a90", "#67867e"], 15, "y", seed);
    box(brush, x, y + height - 31, width, 5, "#4f6b64");
  },
  oil(brush, x, y, width, height, seed) {
    masonry(brush, x, y, width, height, ["#8f5142", "#a05d4b", "#7f483c", "#96584a"], "#4a3330", { width: 26, height: 10 }, seed);
  },
  weather(brush, x, y, width, height) {
    box(brush, x, y, width, height, "#3f6d78");
    for (let px = x + 6; px + 30 < x + width; px += 40) {
      box(brush, px, y + height - 30, 34, 24, "#345c66", 2);
      box(brush, px, y + height - 30, 34, 2, "rgb(255 255 255 / 0.18)");
    }
    box(brush, x, y + height - 36, width, 4, "#c0954a");
  },
  loft(brush, x, y, width, height, seed) {
    planks(brush, x, y, width, height, ["#7d664b", "#876f52", "#725d44"], 17, "y", seed);
    box(brush, x, y + 24, width, 6, "#5a4631");
  },
  boathouse(brush, x, y, width, height, seed) {
    planks(brush, x, y, width, height, ["#5d7f8f", "#678999", "#547585"], 15, "x", seed);
  },
};

type Picture = (brush: Brush, x: number, foot: number) => void;

const window: Picture = (brush, x, foot) => {
  box(brush, x - 23, foot - 62, 46, 40, "#6b4c33", 3);
  box(brush, x - 19, foot - 58, 38, 32, fade(brush, foot - 58, foot - 26, "#203f63", "#5a8ba3"));
  line(brush, [x - 12, foot - 54, x - 17, foot - 38], "rgb(220 240 250 / 0.5)", 1.5);
  line(brush, [x + 9, foot - 50, x + 4, foot - 32], "rgb(220 240 250 / 0.5)", 1.5);
  box(brush, x - 1.5, foot - 58, 3, 32, "#6b4c33");
  box(brush, x - 19, foot - 43, 38, 3, "#6b4c33");
  box(brush, x - 26, foot - 24, 52, 5, "#8d6845", 2);
};
const lifeRing: Picture = (brush, x, foot) => {
  brush.lineWidth = 9;
  for (let i = 0; i < 8; i++) {
    brush.strokeStyle = i % 2 ? "#f1ece0" : "#d0503f";
    brush.beginPath();
    brush.arc(x, foot - 40, 15, (i / 8) * Math.PI * 2, ((i + 1.06) / 8) * Math.PI * 2);
    brush.stroke();
  }
};
const chart: Picture = (brush, x, foot) => {
  box(brush, x - 27, foot - 62, 54, 32, "#e8dcb8", 2);
  for (const [i, size] of [22, 16, 10, 4].entries()) {
    brush.strokeStyle = i % 2 ? "#33658a" : "#7fa3b3";
    brush.lineWidth = 1.5;
    brush.beginPath();
    brush.ellipse(x + 3, foot - 46, size, size * 0.58, 0.3, 0, Math.PI * 2);
    brush.stroke();
  }
  ellipse(brush, x - 24, foot - 59, 2, 2, "#b2473f");
  ellipse(brush, x + 24, foot - 59, 2, 2, "#b2473f");
};
const pipes: Picture = (brush, x, foot) => {
  for (const [up, colour] of [[56, "#8a93a0"], [45, "#c07a3f"]] as const) {
    box(brush, x - 60, foot - up, 120, 7, colour, 3);
    box(brush, x - 60, foot - up, 120, 2.5, "rgb(255 255 255 / 0.35)", 2);
    for (const dx of [-44, 40]) box(brush, x + dx, foot - up - 2, 6, 11, "#454b55", 1);
  }
  ellipse(brush, x, foot - 40, 12, 12, "#454b55");
  ellipse(brush, x, foot - 40, 9, 9, "#f5efdd");
  line(brush, [x, foot - 40, x + 5, foot - 45], "#b2473f", 2);
};
const floats: Picture = (brush, x, foot) => {
  for (const [i, colour] of ["#3f9c93", "#d0a04a", "#4a86ad", "#b2473f"].entries()) {
    const px = x - 33 + i * 22;
    const py = foot - 30 - (i % 2) * 9;
    line(brush, [px, foot - 48, px, py - 8], "#d8c49a", 1.6);
    ellipse(brush, px, py, 9, 9, colour);
    ellipse(brush, px - 3, py - 3, 3, 2.5, "rgb(255 255 255 / 0.6)");
  }
};
const coats: Picture = (brush, x, foot) => {
  box(brush, x - 32, foot - 60, 64, 5, "#6b4c33", 2);
  for (const [i, colour] of ["#d9a62e", "#33658a", "#b2473f"].entries()) {
    const px = x - 20 + i * 20;
    shape(brush, [px - 3, foot - 56, px + 3, foot - 56, px + 9, foot - 24, px - 9, foot - 24], colour);
    line(brush, [px, foot - 54, px, foot - 25], "rgb(0 0 0 / 0.25)", 1.5);
  }
};
const lamp: Picture = (brush, x, foot) => {
  line(brush, [x, foot - 62, x, foot - 54], "#2a2d35", 2);
  lantern(brush, x, foot - 38, 1.2);
};

/** What hangs on each back wall, measured from the middle of the room. */
const HANGING: Record<RoomStyle, [Picture, number][]> = {
  cottage: [[window, -165], [coats, -90], [lamp, 62]],
  oil: [[pipes, -40], [lamp, -190], [lamp, 40], [pipes, 170]],
  weather: [[chart, 32], [window, 92], [lamp, 142]],
  loft: [[window, -160], [lamp, 30], [floats, 86]],
  boathouse: [[lamp, -82], [lamp, 82], [lifeRing, 196]],
};

function decorate(brush: Brush, room: Room, from: number, to: number, foot: number): void {
  for (const [picture, offset] of HANGING[room.style]) {
    const x = room.x + offset;
    if (x > from && x < to) picture(brush, x, foot);
  }
}

export const RING_TALL = 104;
const RING_LOW = 24;

/**
 * One slice of the lighthouse wall, between two angles. It is cut into slices
 * because a bird can be in front of one part and behind another.
 */
export function drawRingSlice(brush: Brush, from: number, to: number): void {
  const { x, y, radiusX, radiusY, thickness } = LIGHTHOUSE;
  const back = Math.sin((from + to) / 2) < 0;
  const up = back ? RING_TALL : RING_LOW;
  // At the back we see the inside of the wall, at the front the outside.
  const faceX = back ? radiusX : radiusX + thickness;
  const faceY = back ? radiusY : radiusY + thickness;

  const band = (low: number, high: number, colour: string) => {
    brush.fillStyle = colour;
    brush.beginPath();
    brush.ellipse(x, y - low, faceX, faceY, 0, from, to);
    brush.ellipse(x, y - high, faceX, faceY, 0, to, from, true);
    brush.closePath();
    brush.fill();
  };
  // Light falls from the left, so the wall is brighter on one side.
  const middle = (from + to) / 2;
  const light = back ? -Math.cos(middle) : Math.cos(middle);
  if (back) {
    band(0, up, "#e4dcc6");
    band(0, 22, "#7d4048");
    band(22, 26, "#c0954a");
    band(up - 20, up, "#b8434f");
    // One seam per slice, where two plaster panels meet.
    const px = x + Math.cos(middle) * faceX;
    const py = y + Math.sin(middle) * faceY;
    line(brush, [px, py - 27, px, py - up + 21], "rgb(110 96 78 / 0.28)", 1.6);
    band(0, 8, "rgb(0 0 0 / 0.3)");
    band(up - 8, up, "rgb(0 0 0 / 0.22)");
  } else {
    band(0, up, "#e9e3d3");
    band(0, 9, "#8a857c");
  }
  band(0, up, light > 0 ? `rgb(255 244 214 / ${light * 0.16})` : `rgb(16 20 40 / ${-light * 0.3})`);

  // The top of the wall.
  const top = (grow: number, shrink: number, colour: string) => {
    brush.fillStyle = colour;
    brush.beginPath();
    brush.ellipse(x, y - up, radiusX + thickness - shrink, radiusY + thickness - shrink, 0, from, to);
    brush.ellipse(x, y - up, radiusX + grow, radiusY + grow, 0, to, from, true);
    brush.closePath();
    brush.fill();
  };
  top(0, 0, "#8f3340");
  top(4, 4, "#d1495b");
  top(18, 9, "#e2727c");
}

/** Round windows and brass lamps, painted over the finished back wall. */
export function drawPorthole(brush: Brush, angle: number, lit: boolean): void {
  const { x, y, radiusX, radiusY } = LIGHTHOUSE;
  const px = x + Math.cos(angle) * radiusX;
  const foot = y + Math.sin(angle) * radiusY;
  const squeeze = Math.max(0.45, Math.abs(Math.sin(angle)));
  if (lit) {
    lantern(brush, px, foot - 48, 1.3);
    return;
  }
  ellipse(brush, px, foot - 54, 19 * squeeze, 19, "#8f6a30");
  ellipse(brush, px, foot - 54, 16 * squeeze, 16, "#e2b660");
  ellipse(brush, px, foot - 54, 13 * squeeze, 13, "#27486b");
  ellipse(brush, px - 3 * squeeze, foot - 58, 6 * squeeze, 5, "rgb(200 230 245 / 0.5)");
}
