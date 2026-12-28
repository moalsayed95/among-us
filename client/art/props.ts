// Every object a bird can bump into, one small function each. They all draw in
// world units, from the footprint in shared/map.ts upwards.
import type { Box, BoxKind, Round, RoundKind } from "../../shared/map.ts";
import { blob, type Brush, box, dice, ellipse, fade, line, masonry, planks, roundedShade, shape } from "./brush.ts";

const BRASS = ["#7a5524", "#e2b660"] as const;

export const ROUND_PAINTERS: Record<RoundKind, (brush: Brush, at: Round) => void> = {
  lamp(brush, { x, y, radiusX, radiusY }) {
    cylinder(brush, x, y, radiusX, radiusY, 16, "#3c3f48", "#6c717c", "#545863");
    cylinder(brush, x, y - 16, radiusX * 0.82, radiusY * 0.82, 16, ...BRASS, "#a87c38");
    // The lens: rings of glass that bend the light into beams.
    const low = y - 34;
    const high = y - 146;
    const wide = 45;
    const glass = brush.createLinearGradient(x - wide, 0, x + wide, 0);
    glass.addColorStop(0, "#6fa9a4");
    glass.addColorStop(0.25, "#e9f6d8");
    glass.addColorStop(0.5, "#fffbe0");
    glass.addColorStop(0.75, "#e2f0cf");
    glass.addColorStop(1, "#5f9a9c");
    brush.fillStyle = glass;
    brush.beginPath();
    brush.moveTo(x - wide * 0.72, low);
    brush.quadraticCurveTo(x - wide * 1.25, (low + high) / 2, x - wide * 0.62, high);
    brush.lineTo(x + wide * 0.62, high);
    brush.quadraticCurveTo(x + wide * 1.25, (low + high) / 2, x + wide * 0.72, low);
    brush.quadraticCurveTo(x, low + 16, x - wide * 0.72, low);
    brush.fill();
    for (let i = 1; i < 10; i++) {
      const at = low + ((high - low) * i) / 10;
      const half = wide * (0.7 + 0.28 * Math.sin((i / 10) * Math.PI));
      brush.strokeStyle = i % 2 ? "rgb(70 120 120 / 0.55)" : "rgb(255 255 255 / 0.8)";
      brush.lineWidth = 2;
      brush.beginPath();
      brush.ellipse(x, at - 3, half, 8, 0, 0.1, Math.PI - 0.1);
      brush.stroke();
    }
    ellipse(brush, x, (low + high) / 2, 18, 20, "rgb(255 236 150 / 0.95)");
    ellipse(brush, x, (low + high) / 2, 10, 12, "#ffffff");
    for (const side of [-1, -0.36, 0.36, 1]) {
      brush.strokeStyle = "#8f6a30";
      brush.lineWidth = 4;
      brush.beginPath();
      brush.moveTo(x + side * wide * 0.72, low + 6);
      brush.quadraticCurveTo(x + side * wide * 1.22, (low + high) / 2, x + side * wide * 0.62, high);
      brush.stroke();
    }
    ellipse(brush, x, high, wide * 0.72, 12, "#7a5524");
    const dome = roundedShade(brush, x - 32, x + 32, ...BRASS);
    brush.fillStyle = dome;
    brush.beginPath();
    brush.ellipse(x, high - 3, wide * 0.66, 30, 0, Math.PI, 0);
    brush.fill();
    ellipse(brush, x, high - 36, 5, 6, "#e2b660");
  },

  stairs(brush, { x, y, radiusX, radiusY }) {
    ellipse(brush, x, y, radiusX, radiusY, "#23252e");
    // Iron steps that climb around a pole. Each one hides part of the one before.
    for (let i = 0; i < 12; i++) {
      const up = i * 8;
      const from = Math.PI * 0.6 + i * 0.5;
      const edge = [0, 0.25, 0.5].flatMap((a) => [
        x + Math.cos(from + a) * radiusX,
        y - up + Math.sin(from + a) * radiusY,
      ]);
      const under = edge.map((value, j) => (j % 2 ? value + 5 : value));
      shape(brush, [x, y - up + 5, ...under], "#23262f");
      shape(brush, [x, y - up, ...edge], i % 2 ? "#717988" : "#828b9a");
      line(brush, edge, "#c0954a", 1.8);
    }
    box(brush, x - 4, y - 112, 8, 112, roundedShade(brush, x - 4, x + 4, "#2d3038", "#8a919c"), 3);
    ellipse(brush, x, y - 112, 7, 5, "#e2b660");
  },

  bell(brush, { x, y, radiusX, radiusY }) {
    cylinder(brush, x, y, radiusX, radiusY, 14, "#6b655f", "#b5aea3", "#a39c91");
    for (const side of [-1, 1]) {
      box(brush, x + side * 32 - 5, y - 108, 10, 100, roundedShade(brush, x + side * 32 - 5, x + side * 32 + 5, "#3d2d20", "#86694a"), 2);
      line(brush, [x + side * 32, y - 84, x + side * 12, y - 106], "#5d4531", 6);
    }
    box(brush, x - 48, y - 118, 96, 13, "#7a5d40", 4);
    box(brush, x - 48, y - 118, 96, 4, "#a07f5b", 3);
    // The bell itself, with its rope.
    const metal = roundedShade(brush, x - 26, x + 26, "#6d4a1e", "#f0c66c");
    box(brush, x - 4, y - 107, 8, 10, "#4b4238");
    brush.fillStyle = metal;
    brush.beginPath();
    brush.moveTo(x - 9, y - 99);
    brush.bezierCurveTo(x - 20, y - 92, x - 14, y - 62, x - 27, y - 52);
    brush.quadraticCurveTo(x, y - 43, x + 27, y - 52);
    brush.bezierCurveTo(x + 14, y - 62, x + 20, y - 92, x + 9, y - 99);
    brush.quadraticCurveTo(x, y - 104, x - 9, y - 99);
    brush.fill();
    line(brush, [x - 19, y - 62, x, y - 58, x + 19, y - 62], "rgb(80 48 14 / 0.6)", 2.5);
    ellipse(brush, x, y - 47, 6, 6, "#4a3214");
    line(brush, [x, y - 42, x + 1, y - 22], "#d8c49a", 3);
    ellipse(brush, x + 1, y - 20, 4, 6, "#b2473f");
  },

  mast(brush, { x, y, radiusX, radiusY }) {
    cylinder(brush, x, y, radiusX, radiusY, 14, "#5b5a62", "#a5a2a4", "#918e91");
    box(brush, x - 5, y - 232, 10, 224, roundedShade(brush, x - 5, x + 5, "#6f6a62", "#f3efe2"), 3);
    box(brush, x - 58, y - 178, 116, 7, "#d9d4c5", 3);
    line(brush, [x - 56, y - 174, x - 14, y - 8], "rgb(230 225 205 / 0.6)", 1.5);
    line(brush, [x + 56, y - 174, x + 14, y - 8], "rgb(230 225 205 / 0.6)", 1.5);
    // Storm flags, blown out by the wind.
    const flag = (fx: number, fy: number, colours: [string, string]) => {
      for (const [i, colour] of colours.entries()) {
        brush.fillStyle = colour;
        brush.beginPath();
        const top = fy + i * 11;
        brush.moveTo(fx, top);
        brush.bezierCurveTo(fx + 14, top - 9, fx + 28, top + 9, fx + 44, top - 2);
        brush.lineTo(fx + 42, top + 11);
        brush.bezierCurveTo(fx + 28, top + 20, fx + 14, top + 2, fx, top + 11);
        brush.fill();
      }
    };
    flag(x + 5, y - 226, ["#c9463d", "#2b2f3a"]);
    flag(x - 52, y - 166, ["#e2b13c", "#e2b13c"]);
    flag(x + 20, y - 166, ["#f1ece0", "#33658a"]);
    ellipse(brush, x, y - 234, 7, 7, "#e2b660");
  },

  table(brush, { x, y, radiusX, radiusY }) {
    ellipse(brush, x, y, 22, 13, "#3a291c");
    box(brush, x - 9, y - 30, 18, 32, "#573d28");
    cylinder(brush, x, y - 24, radiusX, radiusY, 8, "#5d4029", "#9c7048", "#ab7e53");
    ellipse(brush, x, y - 33, radiusX - 8, radiusY - 6, "#b88a5c");
    line(brush, [x - 40, y - 38, x + 38, y - 40], "rgb(90 58 30 / 0.35)", 1.5);
    line(brush, [x - 46, y - 30, x + 46, y - 29], "rgb(90 58 30 / 0.35)", 1.5);
    // A half-eaten supper and a hand of cards.
    ellipse(brush, x - 22, y - 34, 14, 8, "#e9e4d6");
    ellipse(brush, x - 22, y - 34, 9, 5, "#c9d3d2");
    shape(brush, [x - 29, y - 34, x - 20, y - 38, x - 14, y - 34, x - 20, y - 31], "#7f98a8");
    mug(brush, x + 8, y - 40);
    box(brush, x + 22, y - 36, 9, 12, "#f4efe0", 1.5);
    box(brush, x + 29, y - 33, 9, 12, "#f4efe0", 1.5);
    ellipse(brush, x + 34, y - 27, 2, 2, "#b2473f");
  },

  tank(brush, { x, y, radiusX, radiusY }) {
    const up = radiusX * 1.45;
    cylinder(brush, x, y, radiusX, radiusY, up, "#5b2f2a", "#c4674d", "#a4523f");
    for (const at of [0.12, 0.5, 0.88]) {
      brush.strokeStyle = "rgb(60 26 24 / 0.75)";
      brush.lineWidth = 5;
      brush.beginPath();
      brush.ellipse(x, y - up * at, radiusX, radiusY, 0, 0, Math.PI);
      brush.stroke();
      for (let i = 1; i < 9; i++) {
        const angle = (i / 9) * Math.PI;
        ellipse(brush, x + Math.cos(angle) * radiusX, y - up * at + Math.sin(angle) * radiusY, 1.6, 1.6, "#e09a7c");
      }
    }
    ellipse(brush, x, y - up, radiusX * 0.4, radiusY * 0.4, "#3f4550");
    ellipse(brush, x, y - up - 4, radiusX * 0.36, radiusY * 0.36, "#7c8592");
    // Glass gauge: how much oil is left.
    box(brush, x - 5, y - up * 0.72, 10, up * 0.6, "#2a2d35", 4);
    box(brush, x - 3, y - up * 0.44, 6, up * 0.3, "#e8b64a", 3);
    // Drips below the seam.
    line(brush, [x + radiusX * 0.5, y - up * 0.32, x + radiusX * 0.5, y - up * 0.12], "rgb(30 18 24 / 0.5)", 4);
  },

  barrel(brush, { x, y, radiusX, radiusY }) {
    const up = 44;
    const wood = roundedShade(brush, x - radiusX, x + radiusX, "#4a321f", "#a97b4d");
    brush.fillStyle = wood;
    brush.beginPath();
    brush.moveTo(x - radiusX * 0.86, y);
    brush.quadraticCurveTo(x - radiusX * 1.14, y - up / 2, x - radiusX * 0.86, y - up);
    brush.lineTo(x + radiusX * 0.86, y - up);
    brush.quadraticCurveTo(x + radiusX * 1.14, y - up / 2, x + radiusX * 0.86, y);
    brush.ellipse(x, y, radiusX * 0.86, radiusY * 0.8, 0, 0, Math.PI);
    brush.fill();
    for (const side of [-0.55, -0.2, 0.2, 0.55]) {
      line(brush, [x + side * radiusX, y - up + 8, x + side * radiusX * 1.12, y - up / 2, x + side * radiusX, y + 9], "rgb(40 24 12 / 0.4)", 1.3);
    }
    for (const at of [0.2, 0.78]) {
      brush.strokeStyle = "#454b55";
      brush.lineWidth = 5;
      brush.beginPath();
      brush.ellipse(x, y - up * at, radiusX * 0.97, radiusY * 0.8, 0, 0, Math.PI);
      brush.stroke();
    }
    ellipse(brush, x, y - up, radiusX * 0.86, radiusY * 0.8, "#454b55");
    ellipse(brush, x, y - up, radiusX * 0.74, radiusY * 0.66, "#b58858");
    line(brush, [x - 10, y - up - 6, x - 10, y - up + 7], "rgb(70 44 22 / 0.5)", 1.2);
    line(brush, [x + 7, y - up - 8, x + 7, y - up + 8], "rgb(70 44 22 / 0.5)", 1.2);
  },

  telescope(brush, { x, y }) {
    for (const [dx, dy] of [[-24, 8], [24, 8], [0, -12]] as const) {
      line(brush, [x, y - 56, x + dx, y + dy], "#6b4d32", 6);
      line(brush, [x - 1, y - 56, x + dx - 1, y + dy], "#9b7550", 2);
    }
    brush.save();
    brush.translate(x, y - 60);
    brush.rotate(-0.55);
    const tube = fade(brush, -11, 11, "#f3cf7e", "#7a5524");
    box(brush, -44, -8, 40, 16, tube, 3);
    box(brush, -8, -11, 56, 22, tube, 3);
    box(brush, 44, -13, 8, 26, "#5a4020", 3);
    box(brush, -50, -6, 8, 12, "#2d3038", 3);
    box(brush, -10, -12, 5, 24, "#5a4020", 2);
    brush.restore();
  },

  rope(brush, { x, y, radiusX, radiusY }) {
    for (let i = 0; i < 4; i++) {
      const up = i * 8;
      ellipse(brush, x, y - up + 3, radiusX - i, radiusY - i, "#6f5a3a");
      ellipse(brush, x, y - up, radiusX - i, radiusY - i, i % 2 ? "#cdb27c" : "#bda06b");
      brush.strokeStyle = "rgb(96 74 42 / 0.65)";
      brush.lineWidth = 1.5;
      for (let j = 0; j < 22; j++) {
        const angle = (j / 22) * Math.PI;
        const px = x + Math.cos(angle) * (radiusX - i);
        const py = y - up + Math.sin(angle) * (radiusY - i);
        line(brush, [px, py - 4, px + 3, py + 3], "rgb(96 74 42 / 0.65)", 1.5);
      }
    }
    ellipse(brush, x, y - 25, radiusX * 0.62, radiusY * 0.6, "#8a7147");
    ellipse(brush, x, y - 24, radiusX * 0.44, radiusY * 0.4, "#37302a");
    line(brush, [x + radiusX * 0.7, y - 18, x + radiusX + 8, y + 4, x + radiusX + 26, y + 9], "#c4a870", 6);
  },

  rock(brush, { x, y, radiusX, radiusY }) {
    const seed = Math.round(x + y);
    const roll = dice(seed);
    const up = radiusY * 1.5;
    // A crooked crown above a wide base, then one face in light and one in shade.
    const crown: [number, number][] = [
      [-0.72, -0.62 + roll(-0.1, 0.1)],
      [-0.34, -1 + roll(-0.12, 0.12)],
      [0.2, -0.92 + roll(-0.12, 0.12)],
      [0.66, -0.55 + roll(-0.1, 0.1)],
    ];
    const at = crown.map(([dx, dy]) => [x + dx * radiusX, y + dy * up] as const);
    ellipse(brush, x, y, radiusX, radiusY, "#4c4b56");
    shape(brush, [x - radiusX, y, ...at.flat(), x + radiusX, y, x + radiusX * 0.6, y + radiusY * 0.8, x - radiusX * 0.6, y + radiusY * 0.8], "#5f5d68");
    shape(brush, [x - radiusX, y, ...at[0]!, ...at[1]!, x - radiusX * 0.15, y - up * 0.3, x - radiusX * 0.55, y + radiusY * 0.75], "#8d8a92");
    shape(brush, [...at[1]!, ...at[2]!, x + radiusX * 0.3, y - up * 0.32, x - radiusX * 0.15, y - up * 0.3], "#aeaab0");
    shape(brush, [...at[2]!, ...at[3]!, x + radiusX, y, x + radiusX * 0.6, y + radiusY * 0.8, x + radiusX * 0.3, y - up * 0.32], "#6c6974");
    line(brush, [x - radiusX * 0.15, y - up * 0.3, x - radiusX * 0.02, y + radiusY * 0.3, x - radiusX * 0.12, y + radiusY * 0.7], "rgb(30 30 42 / 0.45)", 2);
    brush.fillStyle = "rgb(204 164 62 / 0.6)"; // lichen
    brush.fill(blob(x - radiusX * 0.42, y - up * 0.5, radiusX * 0.16, radiusY * 0.16, seed + 1));
    brush.fill(blob(x + radiusX * 0.08, y - up * 0.72, radiusX * 0.12, radiusY * 0.1, seed + 2));
    brush.fillStyle = "#5c8650"; // moss at the foot
    brush.fill(blob(x - radiusX * 0.6, y + radiusY * 0.62, radiusX * 0.34, radiusY * 0.26, seed + 3));
  },

  gorse(brush, { x, y, radiusX, radiusY }) {
    const roll = dice(Math.round(x + y));
    ellipse(brush, x, y, radiusX, radiusY, "#22402f");
    const leaf = (tone: string, count: number, reach: number, lift: number) => {
      for (let i = 0; i < count; i++) {
        const angle = roll(0, Math.PI * 2);
        const out = Math.sqrt(roll()) * reach;
        const px = x + Math.cos(angle) * radiusX * out;
        const py = y - lift + Math.sin(angle) * radiusY * out * 1.2;
        ellipse(brush, px, py, roll(7, 13), roll(6, 10), tone);
      }
    };
    leaf("#2c5338", 60, 1, 10);
    leaf("#3f6d42", 50, 0.88, 21);
    leaf("#5b8a4b", 32, 0.68, 32);
    leaf("#7fa856", 12, 0.45, 40);
    for (let i = 0; i < 34; i++) {
      const angle = roll(0, Math.PI * 2);
      const out = roll(0.1, 0.92);
      const px = x + Math.cos(angle) * radiusX * out;
      const py = y - 22 + Math.sin(angle) * radiusY * out * 1.2;
      ellipse(brush, px, py, 3.4, 3, "#f2c230");
      ellipse(brush, px - 0.8, py - 0.8, 1.5, 1.3, "#fff0a8");
    }
  },

  "lantern post"(brush, { x, y }) {
    ellipse(brush, x, y, 12, 7, "#24272f");
    box(brush, x - 3.5, y - 92, 7, 92, roundedShade(brush, x - 3.5, x + 3.5, "#22252d", "#6c7380"), 2);
    line(brush, [x, y - 90, x + 18, y - 90], "#363b46", 5);
    line(brush, [x + 2, y - 76, x + 14, y - 89], "#363b46", 3);
    lantern(brush, x + 18, y - 62, 1.25);
  },
};

export const BOX_PAINTERS: Record<BoxKind, (brush: Brush, at: Box) => void> = {
  clockwork(brush, at) {
    const { x, y } = block(brush, at, 62, "#4b4f5a", "#3a3d47");
    // Gears that turn the great lamp.
    gear(brush, x - 18, y - 28, 20, "#d0a04a");
    gear(brush, x + 14, y - 38, 13, "#9ea6b2");
    gear(brush, x + 22, y - 15, 9, "#c07a3f");
    line(brush, [x + 34, y - 62, x + 34, y - 6], "#cbb27e", 2);
    box(brush, x + 29, y - 18, 10, 15, "#22252d", 2);
  },

  shelf(brush, at) {
    const { x, y } = block(brush, at, 66, "#8a6645", "#4a3523");
    const half = at.width / 2;
    for (const up of [34, 4]) box(brush, x - half + 4, y - up, at.width - 8, 4, "#a57d56");
    for (let i = 0; i < 5; i++) {
      oilCan(brush, x - half + 13 + i * 14.5, y - 34, ["#b5503f", "#d0a04a", "#4f8a86"][i % 3]!);
      if (i % 2 === 0) oilCan(brush, x - half + 14 + i * 14.5, y - 4, "#8a93a0");
    }
  },

  stove(brush, at) {
    const { x, y } = at;
    box(brush, x - 9, y - 190, 18, 150, roundedShade(brush, x - 9, x + 9, "#1d2027", "#646b78"), 3);
    const front = block(brush, at, 50, "#40444e", "#2a2d35");
    box(brush, x - 30, front.y - 42, 40, 28, "#15171d", 5);
    box(brush, x - 27, front.y - 39, 34, 22, fade(brush, front.y - 39, front.y - 17, "#ff9d2e", "#ffe28a"), 4);
    for (const dx of [-20, -11, -2]) line(brush, [x + dx, front.y - 40, x + dx, front.y - 16], "#15171d", 2.5);
    ellipse(brush, x + 26, front.y - 34, 4, 4, "#e2b660");
    ellipse(brush, x + 26, front.y - 20, 4, 4, "#e2b660");
    // Kettle on top.
    ellipse(brush, x + 18, y - 53, 16, 12, "#9fb0b4");
    ellipse(brush, x + 14, y - 57, 6, 4, "#dbe7e6");
    line(brush, [x + 31, y - 53, x + 41, y - 62], "#9fb0b4", 5);
    brush.strokeStyle = "#2a2d35";
    brush.lineWidth = 3;
    brush.beginPath();
    brush.arc(x + 18, y - 62, 11, Math.PI, 0);
    brush.stroke();
  },

  bunk(brush, at) {
    const { x, y, width, height } = at;
    const top = y - height / 2 - 20;
    block(brush, at, 20, "#7b583a", "#5a3f29");
    box(brush, x - width / 2 + 5, top + 5, width - 10, height - 9, "#e9e2d0", 6);
    // Two bunks, two blankets.
    const [main, stripe] = y < 600 ? ["#3f6f8c", "#e7d9b0"] : ["#a5503f", "#ead7a4"];
    box(brush, x - width / 2 + 34, top + 3, width - 38, height - 5, main!, 6);
    box(brush, x - width / 2 + 46, top + 3, 7, height - 5, stripe!);
    box(brush, x - width / 2 + 58, top + 3, 3, height - 5, stripe!);
    line(brush, [x + 12, top + 12, x + 40, top + 22, x + 30, top + 42], "rgb(0 0 0 / 0.14)", 3);
    box(brush, x - width / 2 + 9, top + 12, 22, height - 24, "#fbf7ea", 8);
    box(brush, x - width / 2 - 2, top - 14, 7, height + 32, "#6b4b31", 2);
  },

  dresser(brush, at) {
    const { x, y } = block(brush, at, 46, "#9a7049", "#74502f");
    const half = at.width / 2;
    for (const dx of [0, 1, 2]) {
      box(brush, x - half + 5 + dx * 34, y - 41, 31, 17, "#865f3b", 2);
      box(brush, x - half + 5 + dx * 34, y - 21, 31, 17, "#865f3b", 2);
      ellipse(brush, x - half + 20 + dx * 34, y - 32, 2.4, 2.4, "#e2b660");
      ellipse(brush, x - half + 20 + dx * 34, y - 12, 2.4, 2.4, "#e2b660");
    }
    mug(brush, x - 34, y - 62);
    mug(brush, x - 18, y - 60);
    lantern(brush, x + 30, y - 56, 1);
  },

  pump(brush, at) {
    const { x, y } = block(brush, at, 26, "#565c68", "#3b3f49");
    cylinder(brush, x, at.y - 24, 17, 10, 44, "#2f5d5c", "#74b0a6", "#5a968e");
    ellipse(brush, x, y - 46, 10, 10, "#f2ecda");
    line(brush, [x, y - 46, x + 5, y - 52], "#b2473f", 2);
    line(brush, [x - 2, y - 92, x - 30, y - 74], "#8a93a0", 5);
    ellipse(brush, x - 32, y - 73, 5, 5, "#b2473f");
    line(brush, [x - 15, y - 34, x - 40, y - 26, x - 44, y - 2], "#23252e", 6);
  },

  charts(brush, at) {
    const { x, y, width, height } = at;
    const top = y - height / 2 - 34;
    for (const side of [-1, 1]) box(brush, x + side * (width / 2 - 10) - 5, y - 10, 10, height / 2 + 8, "#4a3523");
    box(brush, x - width / 2, top + height, width, 9, "#5f4430", 2);
    box(brush, x - width / 2, top, width, height, "#8d6845", 4);
    brush.save();
    brush.translate(x - 8, top + height / 2);
    brush.rotate(-0.05);
    box(brush, -48, -22, 96, 44, "#e8dcb8", 2);
    brush.fillStyle = "#9fc3bd";
    brush.fill(blob(12, 0, 30, 15, 8));
    brush.fillStyle = "#c9b27a";
    brush.fill(blob(12, 0, 17, 8, 9));
    for (let i = 0; i < 4; i++) line(brush, [-44, -14 + i * 10, 44, -18 + i * 10], "rgb(70 90 110 / 0.3)", 1);
    line(brush, [-38, 14, -14, -4, 4, 6, 34, -14], "#b2473f", 1.8);
    brush.restore();
    ellipse(brush, x + 48, top + 16, 9, 7, "#c0954a");
    ellipse(brush, x + 48, top + 15, 6, 4.5, "#f2ecda");
    line(brush, [x + 34, top + 46, x + 56, top + 34], "#d9d4c5", 3);
  },

  instruments(brush, at) {
    const { x, y } = block(brush, at, 58, "#7d5a3b", "#5f4229");
    // Three dials and a paper drum that draws the pressure.
    const dial = (dx: number, size: number, turn: number) => {
      ellipse(brush, x + dx, y - 32, size + 3, size + 3, "#c0954a");
      ellipse(brush, x + dx, y - 32, size, size, "#f5efdd");
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const at = (r: number) => [x + dx + Math.cos(a) * r, y - 32 + Math.sin(a) * r];
        line(brush, [...at(size - 1), ...at(size - 4)], "#4a4238", 1.2);
      }
      line(brush, [x + dx, y - 32, x + dx + Math.cos(turn) * (size - 3), y - 32 + Math.sin(turn) * (size - 3)], "#b2473f", 2);
    };
    dial(-44, 15, 2.4);
    dial(-8, 12, -0.6);
    box(brush, x + 14, y - 46, 40, 28, "#2a2d35", 3);
    box(brush, x + 17, y - 43, 34, 22, "#f5efdd", 2);
    line(brush, [x + 18, y - 38, x + 26, y - 36, x + 33, y - 30, x + 41, y - 32, x + 50, y - 23], "#33658a", 1.8);
    for (const dx of [-50, -30, 0, 30, 48]) ellipse(brush, x + dx, y - 8, 3, 3, "#e2b660");
  },

  radio(brush, at) {
    const { x, y, height } = at;
    const top = y - height / 2 - 34;
    block(brush, at, 34, "#76543a", "#543a26");
    box(brush, x - 15, top + 4, 36, 50, "#39434a", 4);
    box(brush, x - 15, top + 4, 7, 50, "#232a30", 3);
    for (const dy of [14, 28, 42]) ellipse(brush, x - 11, top + dy, 3, 3, dy === 28 ? "#ffcf5a" : "#7cd0a0");
    line(brush, [x + 12, top + 6, x + 20, top - 42], "#aab2bc", 2);
    ellipse(brush, x + 20, top - 43, 3, 3, "#b2473f");
    box(brush, x - 16, top + 62, 26, 20, "#efe7cf", 2);
    line(brush, [x - 12, top + 68, x + 5, top + 67], "#77706a", 1.2);
    line(brush, [x - 12, top + 73, x + 3, top + 72], "#77706a", 1.2);
  },

  "net rack"(brush, { x, y, width, height }) {
    const foot = y + height / 2;
    const left = x - width / 2;
    for (const at of [left + 4, x, left + width - 4]) {
      box(brush, at - 4, foot - 84, 8, 84, "#6b4c33", 2);
      box(brush, at - 10, foot - 4, 20, 8, "#4a3523", 2);
    }
    box(brush, left - 6, foot - 88, width + 12, 8, "#8d6845", 3);
    for (const [from, colour] of [[left + 8, "#5fa39a"], [x + 8, "#c98a4b"]] as const) {
      const wide = width / 2 - 20;
      const bottom = (dx: number) => foot - 18 + Math.sin((dx / wide) * Math.PI) * 11;
      brush.fillStyle = "rgb(20 30 36 / 0.35)";
      brush.fillRect(from, foot - 80, wide, 62);
      for (let dx = -60; dx <= wide; dx += 8) {
        const a = Math.max(0, dx);
        const b = Math.min(wide, dx + 62);
        line(brush, [from + a, foot - 80 + (a - dx), from + b, Math.min(bottom(b), foot - 80 + (b - dx))], colour, 1.5);
        line(brush, [from + wide - a, foot - 80 + (a - dx), from + wide - b, Math.min(bottom(b), foot - 80 + (b - dx))], colour, 1.5);
      }
      for (let dx = 4; dx < wide; dx += 13) ellipse(brush, from + dx, bottom(dx), 5, 5, "#e3c79a");
    }
  },

  workbench(brush, at) {
    const { x, y, width, height } = at;
    block(brush, at, 34, "#a27a52", "#6b4c33");
    const top = y - height / 2 - 34;
    const tall = height > width;
    const put = (along: number, across: number) =>
      tall ? ([x + across, top + height * along] as const) : ([x - width / 2 + width * along, top + height / 2 + across] as const);
    for (const across of [-0.2, 0.18]) {
      if (tall) line(brush, [x + across * width, top + 4, x + across * width, top + height - 4], "rgb(70 44 22 / 0.35)", 1.3);
      else line(brush, [x - width / 2 + 4, top + height * (0.5 + across), x + width / 2 - 4, top + height * (0.5 + across)], "rgb(70 44 22 / 0.35)", 1.3);
    }
    const [hx, hy] = put(0.26, 0);
    line(brush, [hx - 9, hy + 7, hx + 8, hy - 6], "#c9a878", 4);
    box(brush, hx + 3, hy - 12, 13, 8, "#737b88", 2);
    const [sx, sy] = put(0.55, 2);
    shape(brush, [sx - 12, sy - 4, sx + 12, sy - 6, sx + 12, sy + 1, sx - 12, sy + 6], "#c6ccd4");
    box(brush, sx + 10, sy - 7, 9, 10, "#8f3d3a", 3);
    const [px, py] = put(0.82, 0);
    cylinder(brush, px, py + 3, 9, 6, 12, "#2c4f63", "#5f94a8", "#f0ead8");
  },

  crate(brush, at) {
    const { x, y, width, height } = at;
    const foot = y + height / 2;
    const top = foot - 42 - height;
    planks(brush, x - width / 2, foot - 42, width, 42, ["#96704a", "#a27b53", "#8a6643"], 14, "x", 5);
    planks(brush, x - width / 2, top, width, height, ["#b98f62", "#c0976a", "#ae8559"], 13, "x", 6);
    for (const side of [-1, 1]) box(brush, x + side * (width / 2 - 4) - 4, foot - 42, 8, 42, "#74532f");
    line(brush, [x - width / 2 + 8, foot - 5, x + width / 2 - 8, foot - 38], "#74532f", 6);
    // Glass net floats on top.
    for (const [dx, colour] of [[-14, "#3f9c93"], [4, "#6fae6a"], [17, "#4a86ad"]] as const) {
      ellipse(brush, x + dx, top + 14, 11, 11, colour);
      ellipse(brush, x + dx - 3, top + 10, 4, 3, "rgb(255 255 255 / 0.65)");
    }
  },

  rowboat(brush, { x, y, width, height }) {
    const hull = (grow: number, dy: number) => {
      const half = width / 2 + grow;
      const bow = y - height / 2 - 26 - grow + dy;
      const stern = y + height / 2 - 4 + grow + dy;
      brush.beginPath();
      brush.moveTo(x, bow);
      brush.bezierCurveTo(x + half * 0.9, bow + 24, x + half * 1.1, y, x + half * 0.72, stern);
      brush.quadraticCurveTo(x, stern + 9, x - half * 0.72, stern);
      brush.bezierCurveTo(x - half * 1.1, y, x - half * 0.9, bow + 24, x, bow);
    };
    for (let down = 22; down >= 0; down -= 2) {
      hull(0, down - 14);
      brush.fillStyle = down > 14 ? "#1f3f4c" : "#2f6577";
      brush.fill();
    }
    hull(0, -14);
    brush.fillStyle = "#f0e6cb";
    brush.fill();
    hull(-6, -14);
    brush.fillStyle = "#6d4d32";
    brush.fill();
    brush.save();
    brush.clip();
    planks(brush, x - 50, y - 110, 100, 200, ["#94704c", "#8a6845", "#9c7853"], 13, "y", 21);
    brush.restore();
    for (const dy of [-44, -8, 28]) {
      box(brush, x - width / 2 + 8, y + dy + 8, width - 16, 6, "rgb(0 0 0 / 0.3)");
      box(brush, x - width / 2 + 7, y + dy - 6, width - 14, 14, "#c49a69", 3);
    }
    line(brush, [x - 24, y - 60, x - 12, y + 42], "#dcc08f", 5);
    line(brush, [x + 24, y - 60, x + 12, y + 42], "#dcc08f", 5);
    shape(brush, [x - 17, y + 24, x - 7, y + 22, x - 6, y + 48, x - 14, y + 49], "#b2473f");
    shape(brush, [x + 17, y + 24, x + 7, y + 22, x + 6, y + 48, x + 14, y + 49], "#b2473f");
  },

  oars(brush, { x, y, width, height }) {
    const foot = y + height / 2;
    box(brush, x - width / 2, foot - 12, width, 12, "#4a3523", 3);
    for (let i = 0; i < 5; i++) {
      const px = x - width / 2 + 12 + i * 21.5;
      const colour = ["#b2473f", "#33658a", "#d0a04a"][i % 3]!;
      line(brush, [px, foot - 6, px + 3, foot - 78], "#cfae7c", 5);
      shape(brush, [px - 5, foot - 76, px - 3, foot - 112, px + 9, foot - 112, px + 11, foot - 76], colour);
      shape(brush, [px - 4, foot - 84, px + 10, foot - 84, px + 10, foot - 90, px - 4, foot - 90], "#f0e6cb");
    }
    box(brush, x - width / 2, foot - 56, width, 7, "#7a583a", 3);
  },

  drystone(brush, { x, y, width, height }) {
    const left = x - width / 2;
    const top = y - height / 2 - 26;
    const greys = ["#8a868a", "#9b979a", "#7c797f", "#a5a19f"];
    masonry(brush, left, y + height / 2 - 26, width, 26, greys, "#3c3b45", { width: 24, height: 9 }, Math.round(x));
    const flat = width > height;
    masonry(brush, left, top, width, height, ["#b5b0ae", "#a8a3a3", "#c0bbb6"], "#5a5862", { width: flat ? 27 : 24, height: flat ? 22 : 13 }, Math.round(y));
    const roll = dice(Math.round(x + y));
    for (let i = 0; i < 6; i++) {
      brush.fillStyle = i % 2 ? "rgb(92 134 80 / 0.75)" : "rgb(204 164 62 / 0.45)";
      brush.fill(blob(left + roll(6, width - 6), top + roll(4, height - 4), roll(6, 14), roll(3, 6), i + 2));
    }
  },
};

export function drawPost(brush: Brush, { x, y, radiusX, radiusY }: Round, up: number): void {
  cylinder(brush, x, y, radiusX, radiusY, up, "#6e685f", "#d9d3c4", "#c4bdae");
  ellipse(brush, x, y - up - 3, radiusX * 0.7, radiusY * 0.7, "#d1495b");
  ellipse(brush, x, y - up - 7, radiusX * 0.62, radiusY * 0.62, "#e0707a");
}

/** A box seen from the front and above. Returns the middle of its front foot. */
function block(brush: Brush, { x, y, width, height }: Box, up: number, top: string, front: string) {
  const foot = y + height / 2;
  const left = x - width / 2;
  box(brush, left, foot - up, width, up, front, 3);
  box(brush, left, foot - up, width, up, fade(brush, foot - up, foot, "rgb(255 255 255 / 0.06)", "rgb(0 0 0 / 0.3)"), 3);
  box(brush, left - 2, foot - up - height, width + 4, height + 2, top, 3);
  box(brush, left - 2, foot - up - height, width + 4, 2.5, "rgb(255 255 255 / 0.2)", 2);
  box(brush, left - 2, foot - up - 1, width + 4, 3, "rgb(0 0 0 / 0.25)");
  return { x, y: foot };
}

function cylinder(
  brush: Brush,
  x: number,
  y: number,
  radiusX: number,
  radiusY: number,
  up: number,
  dark: string,
  light: string,
  top: string,
): void {
  brush.fillStyle = roundedShade(brush, x - radiusX, x + radiusX, dark, light);
  brush.beginPath();
  brush.ellipse(x, y, radiusX, radiusY, 0, 0, Math.PI);
  brush.lineTo(x - radiusX, y - up);
  brush.lineTo(x + radiusX, y - up);
  brush.fill();
  ellipse(brush, x, y - up, radiusX, radiusY, light);
  ellipse(brush, x, y - up + 1, radiusX - 3, radiusY - 2.5, top);
}

function gear(brush: Brush, x: number, y: number, size: number, colour: string): void {
  brush.save();
  brush.translate(x, y);
  for (let i = 0; i < 10; i++) {
    brush.rotate(Math.PI / 5);
    box(brush, -size * 0.14, -size * 1.18, size * 0.28, size * 0.4, colour, 1);
  }
  ellipse(brush, 0, 0, size, size, colour);
  ellipse(brush, 0, 0, size * 0.7, size * 0.7, "rgb(0 0 0 / 0.3)");
  for (let i = 0; i < 5; i++) {
    brush.rotate((Math.PI * 2) / 5);
    box(brush, -size * 0.08, -size * 0.75, size * 0.16, size * 0.75, colour);
  }
  ellipse(brush, 0, 0, size * 0.24, size * 0.24, "#2a2d35");
  brush.restore();
}

function oilCan(brush: Brush, x: number, y: number, colour: string): void {
  box(brush, x - 5.5, y - 17, 11, 17, colour, 2);
  box(brush, x - 5.5, y - 17, 3.5, 17, "rgb(255 255 255 / 0.25)", 2);
  shape(brush, [x - 4, y - 17, x + 4, y - 17, x, y - 23], colour);
}

function mug(brush: Brush, x: number, y: number): void {
  brush.strokeStyle = "#dfe6e4";
  brush.lineWidth = 2;
  brush.beginPath();
  brush.arc(x + 6, y + 5, 4, -1.5, 1.5);
  brush.stroke();
  box(brush, x - 6, y, 12, 11, "#dfe6e4", 2);
  ellipse(brush, x, y, 6, 3, "#5a3b26");
}

/** A small storm lantern, hanging with its middle at (x, y). */
export function lantern(brush: Brush, x: number, y: number, size: number): void {
  brush.save();
  brush.translate(x, y);
  brush.scale(size, size);
  brush.strokeStyle = "#2a2d35";
  brush.lineWidth = 1.8;
  brush.beginPath();
  brush.arc(0, -10, 6.5, Math.PI, 0);
  brush.stroke();
  box(brush, -6, -9, 12, 18, "#ffd873", 3);
  ellipse(brush, 0, 1, 3, 5, "#fffbe6");
  box(brush, -7.5, -12, 15, 4, "#a87c38", 2);
  box(brush, -7.5, 7, 15, 5, "#a87c38", 2);
  line(brush, [-6, -8, -6, 8], "#6b4c20", 1.4);
  line(brush, [6, -8, 6, 8], "#6b4c20", 1.4);
  brush.restore();
}
