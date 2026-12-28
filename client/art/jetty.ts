// The lobby's picture: the jetty, the lighthouse and its beam. The page puts its
// text into the light, so the beam always comes from the right and widens to the left.
import { drawBird } from "./bird.ts";
import { box, type Brush, dice, ellipse, FOAM, INK, LAMP, line, planks, shape } from "./brush.ts";

export type Standing = {
  /** Which bird, or null for a place that is still free. */
  bird: number | null;
  /** Where its feet are. */
  x: number;
  y: number;
  /** Seconds since this bird landed. */
  since: number;
};

/** Everything is measured in CSS pixels. */
export type JettyScene = {
  width: number;
  height: number;
  /** Where the deck of the jetty begins, and where its front side begins. */
  deck: number;
  front: number;
  size: number;
  places: Standing[];
  /** How strong the lamp burns, from 0 to 1. */
  light: number;
  /** The Wreckers won, and the lamp is out. */
  dark: boolean;
  /** Seconds. It stands still for people who asked for less motion. */
  time: number;
};

const SKY = "#0f4a3b";
const CLOUD = "#0b3b2e";
const CLOUD_FAR = "#125444";
const SEA = "#0a3329";
const SEA_LINE = "#1c6451";

const layers = { key: "", back: null as HTMLCanvasElement | null, front: null as HTMLCanvasElement | null };

export function drawJetty(canvas: HTMLCanvasElement, scene: JettyScene): void {
  const { width, height, deck, front, places, dark, time } = scene;
  const ratio = devicePixelRatio;
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  const key = [width, height, deck, front, ratio].join();
  if (layers.key !== key) {
    layers.key = key;
    layers.back = paint(scene, ratio, paintSky);
    layers.front = paint(scene, ratio, paintShore);
  }

  const brush = canvas.getContext("2d")!;
  brush.setTransform(1, 0, 0, 1, 0, 0);
  brush.drawImage(layers.back!, 0, 0);
  brush.setTransform(ratio, 0, 0, ratio, 0, 0);
  brush.lineCap = brush.lineJoin = "round";
  if (!dark) drawBeam(brush, scene);
  drawRain(brush, scene);
  brush.setTransform(1, 0, 0, 1, 0, 0);
  brush.drawImage(layers.front!, 0, 0);
  brush.setTransform(ratio, 0, 0, ratio, 0, 0);

  const lamp = lampAt(scene);
  if (dark) box(brush, lamp.x - 15 * lamp.scale, lamp.y - 18 * lamp.scale, 30 * lamp.scale, 37 * lamp.scale, INK, 2);
  ellipse(brush, lamp.x, lamp.y, 9 * lamp.scale, 13 * lamp.scale, dark ? "#2b2150" : "#fff3cf");
  drawWaves(brush, scene);
  if (dark) {
    // Take the light out of everything except the birds.
    brush.fillStyle = "rgb(20 14 40 / 0.66)";
    brush.fillRect(0, 0, width, height);
  }

  const { size } = scene;
  for (const { bird, x, y, since } of places) {
    brush.save();
    brush.translate(x, y);
    brush.scale(size, size);
    if (bird === null) drawFreePlace(brush);
    else {
      // A new bird flies in and lands with a small bounce.
      const landing = Math.min(1, since / 0.55);
      brush.translate(0, -90 * (1 - landing) ** 2);
      brush.globalAlpha = Math.min(1, landing * 2.5);
      const looks = Math.PI / 2 - 0.42 + Math.sin(time * 0.35 + bird * 2.1) * 0.3;
      drawBird(brush, bird, { yaw: looks, stride: landing < 1 ? time * 26 : 0, walking: 1 - landing, time });
    }
    brush.restore();
  }
}

function paint(scene: JettyScene, ratio: number, painter: (brush: Brush, scene: JettyScene) => void): HTMLCanvasElement {
  const picture = document.createElement("canvas");
  picture.width = Math.round(scene.width * ratio);
  picture.height = Math.round(scene.height * ratio);
  const brush = picture.getContext("2d")!;
  brush.scale(ratio, ratio);
  brush.lineCap = brush.lineJoin = "round";
  painter(brush, scene);
  return picture;
}

/** The lamp sits at the top of the tower, and the tower keeps to the right. */
function lampAt({ width, deck }: JettyScene): { x: number; y: number; scale: number } {
  const narrow = width < 760;
  return {
    x: narrow ? width - 46 : width * 0.845,
    y: Math.max(64, deck * (narrow ? 0.12 : 0.24)),
    scale: narrow ? 0.62 : Math.min(1.5, Math.max(0.8, deck / 560)),
  };
}

function horizonOf({ deck }: JettyScene): number {
  return deck * 0.8;
}

function paintSky(brush: Brush, scene: JettyScene): void {
  const { width, height } = scene;
  brush.fillStyle = SKY;
  brush.fillRect(0, 0, width, height);
  // Heavy clouds in flat shapes, further ones lighter.
  const cloud = (x: number, y: number, size: number, fill: string, seed: number) => {
    const roll = dice(seed);
    brush.fillStyle = fill;
    brush.beginPath();
    for (let i = 0; i < 9; i++) {
      const along = (i - 4) * size * 0.42;
      const tall = size * (0.62 - Math.abs(i - 4) * 0.1) * roll(0.8, 1.15);
      brush.moveTo(x + along + tall, y);
      brush.arc(x + along, y, tall, 0, Math.PI * 2);
    }
    brush.fill();
  };
  cloud(width * 0.62, -height * 0.02, height * 0.26, CLOUD_FAR, 11);
  cloud(width * 0.98, height * 0.0, height * 0.2, CLOUD_FAR, 19);
  cloud(width * 0.24, -height * 0.07, height * 0.24, CLOUD, 7);
  cloud(width * 0.8, -height * 0.1, height * 0.24, CLOUD, 23);
  const horizon = horizonOf(scene);
  brush.fillStyle = SEA;
  brush.fillRect(0, horizon, width, height - horizon);
}

/** The beam is one flat shape of light, not a glow: text has to be readable on it. */
function drawBeam(brush: Brush, scene: JettyScene): void {
  const { width, deck, light } = scene;
  const { x, y, scale } = lampAt(scene);
  const narrow = width < 760;
  const bottom = narrow ? deck * 1.02 : deck * 0.99;
  // From a lamp that burns low to one at full strength. Dark text is readable on both.
  const mix = (low: number, full: number) => Math.round(low + (full - low) * light);
  brush.fillStyle = `rgb(${mix(196, 255)} ${mix(148, 200)} ${mix(62, 61)})`;
  brush.beginPath();
  brush.moveTo(x, y - 12 * scale);
  if (narrow) {
    brush.lineTo(0, -height0(scene));
    brush.lineTo(0, bottom);
    brush.lineTo(width * 0.94, bottom);
  } else {
    brush.lineTo(0, -deck * 0.42);
    brush.lineTo(0, bottom);
  }
  brush.lineTo(x, y + 13 * scale);
  brush.fill();
  // The other side of the lamp shines too, but away from us.
  shape(brush, [x, y - 9 * scale, width + 40, y - deck * 0.14, width + 40, y + deck * 0.16, x, y + 9 * scale], `rgb(255 200 61 / ${0.12 + 0.2 * light})`);
}

const height0 = ({ height }: JettyScene) => height * 0.2;

function drawRain(brush: Brush, { width, deck, time }: JettyScene): void {
  const roll = dice(41);
  brush.lineWidth = 1.5;
  brush.strokeStyle = "rgb(241 248 243 / 0.2)";
  brush.beginPath();
  for (let i = 0; i < width / 9; i++) {
    const speed = roll(420, 640);
    const long = roll(9, 22);
    const y = ((roll(0, deck) + time * speed) % (deck + 60)) - 30;
    const x = (roll(0, width + 200) - y * 0.28 + width) % (width + 100);
    brush.moveTo(x, y);
    brush.lineTo(x - long * 0.28, y + long);
  }
  brush.stroke();
}

function paintShore(brush: Brush, scene: JettyScene): void {
  const { width, height, deck, front } = scene;
  const { x, y, scale } = lampAt(scene);
  const horizon = horizonOf(scene);

  // The rock the lighthouse stands on.
  const base = horizon + 26 * scale;
  const foot = 48 * scale;
  const ledge = horizon - 38 * scale;
  shape(brush, [x - foot * 3.2, base, x - foot * 2.4, horizon - 4 * scale, x - foot * 1.5, ledge + 4 * scale, x + foot * 1.4, ledge, x + foot * 2.1, horizon - 14 * scale, x + foot * 3, base], INK);
  shape(brush, [x - foot * 1.5, ledge + 4 * scale, x + foot * 1.4, ledge, x + foot * 0.7, ledge + 15 * scale, x - foot * 0.5, ledge + 20 * scale], "#1b4a3d");

  // The tower, with the same red band as the walls on the island.
  const floor = ledge + 7 * scale;
  const top = y + 26 * scale;
  const half = (at: number) => (21 + (17 * (at - top)) / (floor - top)) * scale;
  const slice = (from: number, to: number, fill: string) =>
    shape(brush, [x - half(from), from, x + half(from), from, x + half(to), to, x - half(to), to], fill);
  const tall = floor - top;
  slice(top, floor, FOAM);
  slice(top + tall * 0.3, top + tall * 0.58, "#b23c40");
  shape(brush, [x + half(top) * 0.25, top, x + half(top), top, x + half(floor), floor, x + half(floor) * 0.3, floor], "rgb(8 38 30 / 0.24)");
  brush.lineWidth = 4.5 * scale;
  brush.strokeStyle = INK;
  brush.stroke(new Path2D(`M${x - half(top)} ${top}L${x - half(floor)} ${floor}H${x + half(floor)}L${x + half(top)} ${top}`));
  for (const at of [0.17, 0.7]) box(brush, x - 5 * scale, top + tall * at, 10 * scale, 17 * scale, INK, 5 * scale);

  // The gallery and the lamp room. The lamp itself is painted live.
  box(brush, x - 31 * scale, y + 20 * scale, 62 * scale, 9 * scale, INK, 3);
  box(brush, x - 17 * scale, y - 20 * scale, 34 * scale, 42 * scale, LAMP, 3);
  brush.strokeRect(x - 17 * scale, y - 20 * scale, 34 * scale, 41 * scale);
  for (const side of [-28, 28]) line(brush, [x + side * scale, y + 22 * scale, x + side * scale, y + 7 * scale], INK, 3 * scale);
  line(brush, [x - 28 * scale, y + 8 * scale, x - 18 * scale, y + 8 * scale], INK, 3 * scale);
  line(brush, [x + 28 * scale, y + 8 * scale, x + 18 * scale, y + 8 * scale], INK, 3 * scale);
  brush.fillStyle = INK;
  brush.fill(new Path2D(`M${x - 24 * scale} ${y - 18 * scale}Q${x} ${y - 58 * scale} ${x + 24 * scale} ${y - 18 * scale}Z`));
  line(brush, [x, y - 36 * scale, x, y - 54 * scale], INK, 4 * scale);

  // The jetty: legs, a deck seen from a little above, and the board in front.
  for (let at = 70; at < width; at += 210) box(brush, at, front, 26, height - front, "#2a1c12");
  planks(brush, 0, deck, width, front - deck, ["#8f6c49", "#84623f", "#977452"], 46, "y", 5);
  brush.fillStyle = "rgb(8 38 30 / 0.28)";
  brush.fillRect(0, deck, width, 5);
  brush.fillStyle = "#3a2718";
  brush.fillRect(0, front, width, height - front);
  brush.fillStyle = "#513822";
  brush.fillRect(0, front, width, 5);
}

function drawWaves(brush: Brush, scene: JettyScene): void {
  const { width, deck, time } = scene;
  const horizon = horizonOf(scene);
  const roll = dice(97);
  brush.strokeStyle = SEA_LINE;
  brush.lineWidth = 3;
  brush.beginPath();
  for (let i = 0; i < width / 34; i++) {
    const down = roll(0.1, 0.92);
    const long = 14 + down * 46;
    const x = roll(-40, width);
    const y = horizon + (deck - horizon) * down;
    const drift = Math.sin(time * 0.7 + i) * 9;
    brush.moveTo(x + drift, y);
    brush.quadraticCurveTo(x + drift + long / 2, y - 5 - down * 4, x + drift + long, y);
  }
  brush.stroke();
}

/** A free place: a lantern that nobody has lit yet. */
function drawFreePlace(brush: Brush): void {
  ellipse(brush, 2, 0, 15, 5, "rgb(8 38 30 / 0.4)");
  brush.strokeStyle = INK;
  brush.lineWidth = 2.6;
  brush.beginPath();
  brush.arc(0, -32, 9, Math.PI, 0);
  brush.stroke();
  box(brush, -9, -30, 18, 27, "#2f5a4c", 4);
  line(brush, [-9, -29, -9, -4], INK, 2.4);
  line(brush, [9, -29, 9, -4], INK, 2.4);
  box(brush, -11.5, -34, 23, 6, INK, 2.5);
  box(brush, -11.5, -6, 23, 7, INK, 2.5);
}
