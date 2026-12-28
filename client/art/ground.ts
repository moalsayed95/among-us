// Everything flat: the sea, the cliffs, the grass, the paths and the floors.
// None of it moves, so it is painted once into one big picture.
import {
  type Box,
  BOX_PROPS,
  COVES,
  doorPosts,
  ISLAND,
  LIGHTHOUSE,
  type Room,
  ROOMS,
  ROUND_PROPS,
  TIDE_POOLS,
  WALL_THICKNESS,
  WORLD,
  wallsOf,
} from "../../shared/map.ts";
import { blob, type Brush, box, dice, ellipse, fade, line, outline, planks, shape } from "./brush.ts";

/**
 * The coast: walk around the island and, in each direction, go out until the
 * sea starts. `margin` moves the line outwards, so that a bird standing on the
 * last free spot still has rock under its feet.
 */
export function coastline(margin: number): Path2D {
  const steps = 420;
  const reach: number[] = [];
  for (let i = 0; i < steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const full = 1 / Math.hypot(dx / (ISLAND.radiusX + margin), dy / (ISLAND.radiusY + margin));
    let far = full;
    for (let r = full * 0.5; r < full; r += 4) {
      const x = ISLAND.x + dx * r;
      const y = ISLAND.y + dy * r;
      const wet = COVES.some(
        (cove) =>
          Math.hypot(
            (x - cove.x) / (cove.radiusX - margin * 0.35),
            (y - cove.y) / (cove.radiusY - margin * 0.35),
          ) < 1,
      );
      if (wet) {
        far = r;
        break;
      }
    }
    // Several waves of different lengths look like rock. One would look like a cog.
    const rough = Math.sin(angle * 23) * 7 + Math.sin(angle * 41 + 2) * 5 + Math.sin(angle * 9) * 6;
    reach.push(far + rough);
  }
  const points = reach.map((_, i) => {
    let sum = 0;
    for (let j = -2; j <= 2; j++) sum += reach[(i + j + steps) % steps]!;
    const angle = (i / steps) * Math.PI * 2;
    return {
      x: ISLAND.x + (Math.cos(angle) * sum) / 5,
      y: ISLAND.y + (Math.sin(angle) * sum) / 5,
    };
  });
  return outline(points);
}

const PATHS: { width: number; points: [number, number][] }[] = [
  { width: 92, points: [[1600, 1130], [1605, 1240], [1600, 1390]] },
  { width: 74, points: [[1300, 905], [1220, 900], [1150, 830], [1100, 720], [1040, 680]] },
  { width: 74, points: [[1900, 905], [1990, 900], [2050, 820], [2090, 710], [2150, 660]] },
  { width: 66, points: [[1230, 890], [1080, 980], [930, 1160], [760, 1190]] },
  { width: 66, points: [[1980, 890], [2090, 900], [2240, 1060], [2310, 1160], [2430, 1170]] },
  { width: 72, points: [[1500, 1430], [1330, 1450], [1120, 1420], [1000, 1450], [1000, 1510]] },
  { width: 60, points: [[1230, 1680], [1330, 1640], [1440, 1560], [1540, 1460]] },
  { width: 70, points: [[1720, 1430], [1850, 1460], [1980, 1420], [2150, 1440], [2320, 1450]] },
  { width: 58, points: [[2520, 1280], [2500, 1370], [2380, 1450]] },
  { width: 56, points: [[760, 800], [750, 900], [810, 1030], [890, 1180]] },
  { width: 56, points: [[2300, 770], [2290, 890], [2230, 1040]] },
  { width: 56, points: [[1200, 890], [1240, 700], [1340, 570], [1480, 470], [1600, 440]] },
  { width: 56, points: [[2020, 850], [1960, 690], [1850, 560], [1720, 470], [1600, 440]] },
  // Down to the pontoon, and on from the other side.
  { width: 56, points: [[620, 1310], [585, 1370], [592, 1440]] },
  { width: 56, points: [[708, 1528], [735, 1450], [860, 1435], [1000, 1450]] },
];

const FLOORS: Record<Room["style"], (brush: Brush, floor: Box) => void> = {
  cottage: (brush, floor) => {
    boards(brush, floor, ["#9b6f47", "#a67a50", "#8f6540", "#a1744b"], 22, "x");
    rug(brush, floor.x + 70, floor.y + 40, 122, 76, "#8f3d3a", "#e3c48d");
  },
  oil: (brush, floor) => {
    tiles(brush, floor, 44, ["#6f7376", "#777b7d", "#686c70", "#73777a"]);
    for (const [x, y, r] of [[2250, 650, 40], [2420, 690, 54], [2210, 560, 22]] as const) {
      brush.fillStyle = "rgb(18 16 28 / 0.55)";
      brush.fill(blob(x, y, r, r * 0.5, x));
      brush.fillStyle = "rgb(140 120 190 / 0.18)";
      brush.fill(blob(x - 4, y - 3, r * 0.6, r * 0.26, y));
    }
  },
  weather: (brush, floor) => {
    tiles(brush, floor, 40, ["#5e8587", "#d3cfba", "#d3cfba", "#5e8587"], true);
    rug(brush, floor.x + 20, floor.y + 22, 110, 62, "#2d4a63", "#d9b56a");
  },
  loft: (brush, floor) => {
    boards(brush, floor, ["#8a7a62", "#94846a", "#80705a", "#8d7d66"], 26, "y");
    const roll = dice(77);
    for (let i = 0; i < 26; i++) {
      const x = roll(floor.x - 90, floor.x + 120);
      const y = roll(floor.y - 40, floor.y + 110);
      line(brush, [x, y, x + roll(-14, 14), y + roll(-8, 8)], "rgb(226 205 150 / 0.55)", 2);
    }
  },
  boathouse: (brush, floor) => {
    boards(brush, floor, ["#75624e", "#7e6b55", "#6c5a47", "#786550"], 30, "x");
    // The slip: rollers that lead a boat down to the water.
    const left = floor.x - 78;
    box(brush, left, floor.y - 90, 156, 230, "#4f463c");
    for (let y = floor.y - 80; y < floor.y + 140; y += 26) {
      box(brush, left + 8, y, 140, 9, "#a08b6c", 4);
      box(brush, left + 8, y + 6, 140, 4, "rgb(0 0 0 / 0.35)", 2);
    }
  },
};

/** Paint the whole ground, `scale` pixels to a world unit. */
export function paintGround(scale: number): HTMLCanvasElement {
  const picture = document.createElement("canvas");
  picture.width = Math.ceil(WORLD.width * scale);
  picture.height = Math.ceil(WORLD.height * scale);
  const brush = picture.getContext("2d")!;
  brush.scale(scale, scale);
  brush.lineCap = "round";
  brush.lineJoin = "round";

  const land = coastline(46);
  paintSea(brush, land);
  paintCliffs(brush, land);
  brush.save();
  brush.clip(land);
  paintGrass(brush);
  paintShore(brush, land);
  paintPaths(brush);
  paintPlaza(brush);
  brush.restore();
  for (const pool of TIDE_POOLS) paintPool(brush, pool);
  paintSlip(brush);
  for (const room of ROOMS) paintFloor(brush, room);
  paintLampRoom(brush);
  paintShadows(brush);
  return picture;
}

function paintSea(brush: Brush, land: Path2D): void {
  brush.fillStyle = "#123f55";
  brush.fillRect(0, 0, WORLD.width, WORLD.height);
  // The water gets lighter where it gets shallow.
  for (const [width, colour] of [
    [420, "rgb(28 92 108 / 0.35)"],
    [300, "rgb(34 108 120 / 0.4)"],
    [190, "rgb(48 130 136 / 0.45)"],
    [110, "rgb(84 160 156 / 0.5)"],
  ] as const) {
    brush.strokeStyle = colour;
    brush.lineWidth = width;
    brush.stroke(land);
  }
  const roll = dice(5);
  for (let i = 0; i < 900; i++) {
    const x = roll(0, WORLD.width);
    const y = roll(0, WORLD.height);
    const wide = roll(12, 46);
    brush.strokeStyle = i % 3 ? "rgb(8 34 50 / 0.28)" : "rgb(180 225 225 / 0.13)";
    brush.lineWidth = roll(1.5, 3.5);
    brush.beginPath();
    brush.moveTo(x, y);
    brush.quadraticCurveTo(x + wide / 2, y - roll(4, 10), x + wide, y);
    brush.stroke();
  }
}

function paintCliffs(brush: Brush, land: Path2D): void {
  // The same outline, lower and lower: the rock face we see below the grass.
  for (let down = 62; down > 0; down -= 2) {
    brush.save();
    brush.translate(0, down);
    const band = Math.floor(down / 11) % 2;
    brush.fillStyle = down > 54 ? "#2c2f3a" : down < 5 ? "#8b8787" : band ? "#5c5a64" : "#6a6870";
    brush.fill(land);
    brush.restore();
  }
  // Cracks, only where the rock face shows.
  const roll = dice(11);
  brush.save();
  for (let i = 0; i < 520; i++) {
    const angle = roll(0, Math.PI);
    const x = ISLAND.x + Math.cos(angle) * (ISLAND.radiusX + 46) * roll(0.7, 1);
    const y = ISLAND.y + Math.sin(angle) * (ISLAND.radiusY + 46);
    const colour = i % 3 ? "rgb(30 30 42 / 0.4)" : "rgb(190 188 190 / 0.25)";
    for (let look = 0; look < 260; look += 6) {
      if (!hits(brush, land, x, y - look)) continue;
      const top = y - look + 8;
      line(brush, [x, top, x + roll(-5, 5), top + roll(14, 26), x + roll(-7, 7), top + roll(30, 50)], colour, roll(1.5, 3.5));
      break;
    }
  }
  brush.restore();
}

/** isPointInPath works in pixels, so convert from world units first. */
function hits(brush: Brush, path: Path2D, x: number, y: number): boolean {
  const { a, e, f } = brush.getTransform();
  return brush.isPointInPath(path, x * a + e, y * a + f);
}

function paintGrass(brush: Brush): void {
  const base = brush.createRadialGradient(1600, 1000, 200, 1600, 1100, 1500);
  base.addColorStop(0, "#6f9a5c");
  base.addColorStop(0.6, "#5d8a58");
  base.addColorStop(1, "#4a7352");
  brush.fillStyle = base;
  brush.fillRect(0, 0, WORLD.width, WORLD.height);

  const roll = dice(23);
  const greens = ["#7fa862", "#4f7d50", "#8aa65c", "#456f4c", "#94a964"];
  for (let i = 0; i < 260; i++) {
    brush.globalAlpha = roll(0.12, 0.32);
    brush.fillStyle = greens[i % greens.length]!;
    const size = roll(40, 150);
    brush.fill(blob(roll(150, 3050), roll(150, 2100), size, size * roll(0.4, 0.6), i + 1));
  }
  brush.globalAlpha = 1;
  // Blades, bent the same way by the same wind.
  for (let i = 0; i < 15000; i++) {
    const x = roll(150, 3050);
    const y = roll(150, 2100);
    const high = roll(5, 12);
    brush.strokeStyle = ["#87ad66", "#3f6b48", "#a3b86f", "#557f50"][i % 4]!;
    brush.globalAlpha = roll(0.35, 0.8);
    brush.lineWidth = roll(1, 2);
    brush.beginPath();
    brush.moveTo(x, y);
    brush.quadraticCurveTo(x + 1, y - high * 0.7, x + high * 0.6, y - high);
    brush.stroke();
  }
  brush.globalAlpha = 1;
  // Sea pinks and daisies in loose groups.
  for (let i = 0; i < 90; i++) {
    const x = roll(250, 2950);
    const y = roll(250, 2000);
    const colour = ["#e79ab8", "#f4efe0", "#e8c65a"][i % 3]!;
    for (let j = 0; j < 7; j++) {
      const fx = x + roll(-26, 26);
      const fy = y + roll(-13, 13);
      line(brush, [fx, fy, fx + 1, fy - 5], "#3f6b48", 1.4);
      ellipse(brush, fx + 1, fy - 6, 2.7, 2.3, colour);
    }
  }
}

function paintShore(brush: Brush, land: Path2D): void {
  // Bare rock along the edge, where the spray lets nothing grow.
  brush.strokeStyle = "rgb(120 118 118 / 0.5)";
  brush.lineWidth = 104;
  brush.stroke(land);
  brush.strokeStyle = "#918d8c";
  brush.lineWidth = 64;
  brush.stroke(land);
  brush.strokeStyle = "#aca7a2";
  brush.lineWidth = 22;
  brush.stroke(land);
  const roll = dice(31);
  for (let i = 0; i < 1500; i++) {
    const angle = roll(0, Math.PI * 2);
    const out = roll(0.95, 1.03);
    const x = ISLAND.x + Math.cos(angle) * ISLAND.radiusX * out;
    const y = ISLAND.y + Math.sin(angle) * ISLAND.radiusY * out;
    pebble(brush, x, y, roll(3, 13), roll);
  }
  // Sand around the tide pools.
  for (const [width, colour] of [[1, "#b39f78"], [0.9, "#c6b48b"], [0.72, "#cfbf98"]] as const) {
    brush.fillStyle = colour;
    brush.fill(blob(2320, 1620, 380 * width, 235 * width, 9));
  }
  for (let i = 0; i < 380; i++) {
    const angle = roll(0, Math.PI * 2);
    const out = Math.sqrt(roll()) * 0.92;
    const x = 2320 + Math.cos(angle) * 370 * out;
    const y = 1620 + Math.sin(angle) * 225 * out;
    if (i % 6 === 0) pebble(brush, x, y, roll(3, 8), roll);
    else line(brush, [x, y, x + roll(8, 26), y + roll(-2, 2)], "rgb(120 98 66 / 0.22)", 1.5);
  }
}

function pebble(brush: Brush, x: number, y: number, size: number, roll: () => number): void {
  const grey = ["#6f6d72", "#9b9793", "#bab4ab", "#7f7c80"][Math.floor(roll() * 3.99)]!;
  ellipse(brush, x + 1.5, y + size * 0.25, size, size * 0.62, "rgb(20 24 34 / 0.35)");
  ellipse(brush, x, y, size, size * 0.6, grey);
  ellipse(brush, x - size * 0.25, y - size * 0.18, size * 0.5, size * 0.24, "rgb(255 255 255 / 0.22)");
}

function paintPaths(brush: Brush): void {
  const tracks = PATHS.map(({ width, points }) => ({ width, points, track: smoothTrack(points) }));
  // All edges first, then all middles, so crossings join up without a seam.
  for (const [extra, colour] of [
    [16, "#626d49"],
    [0, "#8d7c5f"],
    [-16, "#a08e6d"],
  ] as const) {
    for (const { width, track } of tracks) {
      brush.strokeStyle = colour;
      brush.lineWidth = width + extra;
      brush.stroke(track);
    }
  }
  for (const { width, points, track } of tracks) layStones(brush, points, width, track);
}

function smoothTrack(points: [number, number][]): Path2D {
  const track = new Path2D();
  track.moveTo(...points[0]!);
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i]!;
    const [nextX, nextY] = points[i + 1]!;
    const last = i === points.length - 2;
    track.quadraticCurveTo(x, y, last ? nextX : (x + nextX) / 2, last ? nextY : (y + nextY) / 2);
  }
  return track;
}

function layStones(brush: Brush, points: [number, number][], width: number, track: Path2D): void {
  // Flat stones, laid along straight lines between the points.
  const roll = dice(points[0]![0] + points.length);
  for (let i = 0; i < points.length - 1; i++) {
    const [x1, y1] = points[i]!;
    const [x2, y2] = points[i + 1]!;
    const count = Math.hypot(x2 - x1, y2 - y1) / 15;
    for (let j = 0; j < count; j++) {
      const x = x1 + ((x2 - x1) * j) / count + roll(-width, width) * 0.34;
      const y = y1 + ((y2 - y1) * j) / count + roll(-width, width) * 0.3;
      if (!strokeHits(brush, track, width - 20, x, y)) continue;
      flagstone(brush, x, y, roll(9, 17), roll);
    }
  }
}

function strokeHits(brush: Brush, path: Path2D, width: number, x: number, y: number): boolean {
  const { a, e, f } = brush.getTransform();
  brush.lineWidth = width;
  return brush.isPointInStroke(path, x * a + e, y * a + f);
}

function flagstone(brush: Brush, x: number, y: number, size: number, roll: () => number): void {
  const colour = ["#a7a29a", "#b7b1a6", "#989490", "#aca79f"][Math.floor(roll() * 3.99)]!;
  const seed = 1 + Math.floor(roll() * 9999);
  brush.fillStyle = "rgb(50 42 34 / 0.45)";
  brush.fill(blob(x + 1, y + 2.5, size, size * 0.62, seed));
  brush.fillStyle = colour;
  brush.fill(blob(x, y, size, size * 0.6, seed));
  brush.fillStyle = "rgb(255 255 255 / 0.13)";
  brush.fill(blob(x - 1.5, y - 1.5, size * 0.66, size * 0.34, seed));
}

/** The meeting place: rings of stone around the storm bell. */
function paintPlaza(brush: Brush): void {
  const x = 1600;
  const y = 1410;
  brush.fillStyle = "rgb(70 78 52 / 0.45)";
  brush.fill(blob(x, y, 268, 172, 3));
  ellipse(brush, x, y, 252, 160, "#857b6d");
  const roll = dice(41);
  for (let ring = 5; ring >= 1; ring--) {
    const outer = ring * 0.2;
    const inner = outer - 0.185;
    const stones = 7 + ring * 6;
    for (let i = 0; i < stones; i++) {
      const from = ((i + ring * 0.37) / stones) * Math.PI * 2;
      const to = from + (Math.PI * 2) / stones - 0.03 / outer;
      const tone = roll(-9, 9) + (ring % 2 ? 0 : -14);
      brush.fillStyle = `rgb(${172 + tone} ${166 + tone} ${154 + tone})`;
      brush.beginPath();
      brush.ellipse(x, y, 246 * outer, 155 * outer, 0, from, to);
      brush.ellipse(x, y, 246 * inner, 155 * inner, 0, to, from, true);
      brush.closePath();
      brush.fill();
    }
  }
  // Eight brass compass points set into the stone.
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const long = i % 2 ? 0.52 : 0.86;
    const at = (a: number, r: number) => [x + Math.cos(a) * 246 * r, y + Math.sin(a) * 155 * r];
    shape(
      brush,
      [...at(angle, long), ...at(angle + 0.3, 0.2), x, y, ...at(angle - 0.3, 0.2)],
      i % 2 ? "rgb(70 92 104 / 0.6)" : "rgb(190 146 66 / 0.75)",
    );
  }
}

function paintPool(brush: Brush, pool: { x: number; y: number; radiusX: number; radiusY: number }): void {
  const { x, y, radiusX, radiusY } = pool;
  const seed = Math.round(x);
  const roll = dice(seed);
  brush.fillStyle = "rgb(90 72 48 / 0.4)";
  brush.fill(blob(x, y + 4, radiusX + 20, radiusY + 16, seed));
  brush.fillStyle = "#77726f";
  brush.fill(blob(x, y, radiusX + 12, radiusY + 9, seed));
  const water = blob(x, y, radiusX, radiusY, seed);
  const deep = brush.createRadialGradient(x, y + radiusY * 0.3, 4, x, y, radiusX);
  deep.addColorStop(0, "#134f60");
  deep.addColorStop(0.7, "#2a8089");
  deep.addColorStop(1, "#6fbcb1");
  brush.fillStyle = deep;
  brush.fill(water);
  brush.save();
  brush.clip(water);
  for (let i = 0; i < 9; i++) {
    const wx = x + roll(-0.7, 0.7) * radiusX;
    const wy = y + roll(-0.6, 0.6) * radiusY;
    if (i % 3 === 0) {
      starfish(brush, wx, wy, roll(8, 12), i % 2 ? "#e0764f" : "#d9a441");
    } else {
      for (let j = 0; j < 5; j++) {
        const bend = roll(-10, 10);
        brush.strokeStyle = j % 2 ? "#4f8a55" : "#86993f";
        brush.lineWidth = 3;
        brush.beginPath();
        brush.moveTo(wx + j * 4, wy);
        brush.quadraticCurveTo(wx + j * 4 + bend, wy - 9, wx + j * 4 + bend * 0.4, wy - 19);
        brush.stroke();
      }
    }
  }
  // A dark lip at the top, because the water sits lower than the sand.
  brush.strokeStyle = "rgb(12 36 48 / 0.55)";
  brush.lineWidth = 12;
  brush.translate(0, -3);
  brush.stroke(water);
  brush.restore();
  for (let i = 0; i < 26; i++) {
    const angle = roll(0, Math.PI * 2);
    pebble(brush, x + Math.cos(angle) * (radiusX + 9), y + Math.sin(angle) * (radiusY + 7), roll(5, 13), roll);
  }
}

function starfish(brush: Brush, x: number, y: number, size: number, colour: string): void {
  const points: number[] = [];
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    const reach = i % 2 ? size * 0.42 : size;
    points.push(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach * 0.7);
  }
  shape(brush, points, colour);
  ellipse(brush, x, y, size * 0.2, size * 0.14, "rgb(255 255 255 / 0.35)");
}

/** Wooden slip from the boathouse door into the cove, on piles. */
function paintSlip(brush: Brush): void {
  const top = 1780;
  box(brush, 896, top + 40, 208, 142, "rgb(6 26 38 / 0.45)", 6);
  for (const x of [900, 1088]) box(brush, x, top + 100, 13, 74, "#3d342b", 3);
  planks(brush, 892, top, 216, 128, ["#7c6a54", "#857259", "#71604b"], 19, "x", 19);
  box(brush, 892, top + 126, 216, 9, "#443a30");
}

function paintFloor(brush: Brush, room: Room): void {
  const t = WALL_THICKNESS;
  const left = room.x - room.width / 2;
  const top = room.y - room.height / 2;
  // Flat stone under the walls and in the doorways.
  box(brush, left - t, top - t, room.width + 2 * t, room.height + 2 * t, "#80796f");
  FLOORS[room.style](brush, room);
}

function boards(brush: Brush, { x, y, width, height }: Box, colours: string[], board: number, along: "x" | "y"): void {
  planks(brush, x - width / 2, y - height / 2, width, height, colours, board, along, Math.round(x));
}

function tiles(brush: Brush, floor: Box, size: number, colours: string[], chequered = false): void {
  const { x, y, width, height } = floor;
  const left = x - width / 2;
  const top = y - height / 2;
  const roll = dice(Math.round(x));
  brush.save();
  brush.beginPath();
  brush.rect(left, top, width, height);
  brush.clip();
  const high = size * 0.74;
  for (let row = 0; row * high < height; row++) {
    for (let column = 0; column * size < width; column++) {
      const pick = chequered ? (row + column) % 2 : Math.floor(roll(0, 3.99));
      const tx = left + column * size;
      const ty = top + row * high;
      box(brush, tx, ty, size, high, "rgb(30 34 40)");
      box(brush, tx + 1, ty + 1, size - 2, high - 2, colours[pick]!, 2);
      box(brush, tx + 1, ty + 1, size - 2, 1.5, "rgb(255 255 255 / 0.14)");
      if (roll() < 0.12) {
        line(brush, [tx + roll(4, 20), ty + 4, tx + roll(10, 30), ty + high - 6], "rgb(0 0 0 / 0.22)", 1.2);
      }
    }
  }
  brush.restore();
}

function rug(brush: Brush, x: number, y: number, radiusX: number, radiusY: number, main: string, trim: string): void {
  ellipse(brush, x + 2, y + 4, radiusX, radiusY, "rgb(0 0 0 / 0.25)");
  ellipse(brush, x, y, radiusX, radiusY, trim);
  ellipse(brush, x, y, radiusX - 7, radiusY - 5, main);
  ellipse(brush, x, y, radiusX - 22, radiusY - 15, trim);
  ellipse(brush, x, y, radiusX - 26, radiusY - 18, main);
}

function paintLampRoom(brush: Brush): void {
  const { x, y, radiusX, radiusY, thickness } = LIGHTHOUSE;
  ellipse(brush, x, y + 6, radiusX + thickness + 12, radiusY + thickness + 10, "rgb(40 44 38 / 0.5)");
  ellipse(brush, x, y, radiusX + thickness, radiusY + thickness, "#8a857c");
  ellipse(brush, x, y, radiusX, radiusY, "#4d4a50");
  const roll = dice(61);
  // Wedges of stone that all point at the lamp.
  for (const [outer, inner, stones] of [[0.99, 0.76, 34], [0.75, 0.53, 26], [0.52, 0.3, 18]] as const) {
    for (let i = 0; i < stones; i++) {
      const from = (i / stones) * Math.PI * 2;
      const to = from + (Math.PI * 2) / stones - 0.012 / outer;
      const tone = roll(-8, 8) + (i % 2 ? 0 : -16);
      brush.fillStyle = `rgb(${158 + tone} ${146 + tone} ${132 + tone})`;
      brush.beginPath();
      brush.ellipse(x, y, radiusX * outer, radiusY * outer, 0, from, to);
      brush.ellipse(x, y, radiusX * inner, radiusY * inner, 0, to, from, true);
      brush.closePath();
      brush.fill();
    }
  }
  // A brass rail in the floor, which the lamp turns on.
  ellipse(brush, x, y, radiusX * 0.32, radiusY * 0.34, "#5b4320");
  ellipse(brush, x, y, radiusX * 0.31, radiusY * 0.325, "#c0954a");
  ellipse(brush, x, y, radiusX * 0.285, radiusY * 0.295, "#3d3b42");
}

/** Soft dark patches that make things stand on the ground instead of float. */
function paintShadows(brush: Brush): void {
  brush.save();
  brush.fillStyle = "rgb(12 18 34 / 0.34)";
  const cast = (path: () => void, far: number) => {
    for (const part of [1, 0.6, 0.25]) {
      brush.save();
      brush.globalAlpha = 0.5;
      brush.translate(far * part, far * part * 0.55);
      brush.beginPath();
      path();
      brush.fill();
      brush.restore();
    }
  };
  for (const thing of BOX_PROPS) {
    const { x, y, width, height } = thing;
    cast(() => brush.roundRect(x - width / 2 - 2, y - height / 2, width + 4, height + 4, 6), 16);
  }
  for (const { x, y, radiusX, radiusY } of [...ROUND_PROPS, ...doorPosts(LIGHTHOUSE)]) {
    cast(() => brush.ellipse(x, y + 2, radiusX + 2, radiusY + 2, 0, 0, Math.PI * 2), 14);
  }
  for (const room of ROOMS) {
    for (const wall of wallsOf(room)) {
      const { x, y, width, height, side } = wall;
      cast(() => brush.rect(x - width / 2, y - height / 2, width, height), side === "north" ? 26 : 12);
      if (side !== "north") continue;
      const foot = y + height / 2;
      brush.save();
      brush.fillStyle = fade(brush, foot, foot + 46, "rgb(10 14 28 / 0.5)", "rgb(10 14 28 / 0)");
      brush.fillRect(x - width / 2, foot, width, 46);
      brush.restore();
    }
  }
  // The same under the back wall of the round room.
  const { x, y, radiusX, radiusY } = LIGHTHOUSE;
  brush.beginPath();
  brush.ellipse(x, y, radiusX, radiusY, 0, 0, Math.PI * 2);
  brush.clip();
  brush.strokeStyle = "rgb(10 14 28 / 0.14)";
  for (const width of [90, 62, 36, 16]) {
    brush.lineWidth = width;
    brush.beginPath();
    brush.ellipse(x, y, radiusX, radiusY, 0, Math.PI, Math.PI * 2);
    brush.stroke();
  }
  brush.restore();
}
