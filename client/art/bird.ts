// The Keepers: ten seabirds in oilskin coats.
//
// A bird is not a set of pictures. It is a few points in 3D (beak, eyes, feet,
// wings) that we turn and then flatten. So one description is enough to draw a
// bird from every side, and it can turn smoothly.
import { BIRDS } from "../../shared/protocol.ts";
import { type Brush, ellipse, line, shape } from "./brush.ts";
import { lantern } from "./props.ts";

type Look = {
  coat: string;
  trim: string;
  /** Feathers: the head, the wing tips and the tail. */
  feather: string;
  beak: string;
  beakTip: string;
  legs: string;
  /** Length and thickness of the beak. */
  beakLength: number;
  beakSize: number;
  /** Length of the neck, and how wide and tall the body is. */
  neck: number;
  width: number;
  height: number;
  head: number;
  eye: string;
};

// In the same order as BIRDS. Coat, outline and beak all differ, so nobody has
// to rely on colour alone.
const LOOKS: Record<(typeof BIRDS)[number], Look> = {
  Puffin: { coat: "#f2b51f", trim: "#b87a10", feather: "#20242e", beak: "#f0642b", beakTip: "#ffc24a", legs: "#f0642b", beakLength: 17, beakSize: 12, neck: 0, width: 22, height: 46, head: 17, eye: "#1a1a1a" },
  Heron: { coat: "#3f6fb0", trim: "#274a7c", feather: "#aebccb", beak: "#e8a92e", beakTip: "#c98a1c", legs: "#8b7a4a", beakLength: 34, beakSize: 5, neck: 26, width: 16, height: 52, head: 12, eye: "#e8c22e" },
  Gull: { coat: "#d23c3c", trim: "#8e2229", feather: "#f6f5ef", beak: "#f3b52c", beakTip: "#d9432f", legs: "#efa08c", beakLength: 17, beakSize: 6.5, neck: 3, width: 20, height: 48, head: 15, eye: "#e8c22e" },
  Pelican: { coat: "#2fa8a0", trim: "#1b6b69", feather: "#fbf3ea", beak: "#f2a24a", beakTip: "#dd6d3b", legs: "#e08a4a", beakLength: 40, beakSize: 6, neck: 12, width: 25, height: 50, head: 14, eye: "#1a1a1a" },
  Cormorant: { coat: "#ee7a2b", trim: "#a34a12", feather: "#1f3a3c", beak: "#d9c28c", beakTip: "#8d7646", legs: "#2b2f35", beakLength: 24, beakSize: 4.5, neck: 17, width: 17, height: 48, head: 12, eye: "#39c2a0" },
  Tern: { coat: "#8a5cc4", trim: "#573486", feather: "#f4f6f8", beak: "#e23a34", beakTip: "#7c1a1e", legs: "#e23a34", beakLength: 21, beakSize: 4, neck: 0, width: 14, height: 40, head: 13, eye: "#1a1a1a" },
  Oystercatcher: { coat: "#e9e2cf", trim: "#a4977c", feather: "#17191f", beak: "#f2562a", beakTip: "#f58a3c", legs: "#f0a7a0", beakLength: 31, beakSize: 4.5, neck: 3, width: 19, height: 44, head: 14, eye: "#f2562a" },
  Gannet: { coat: "#2b3a5e", trim: "#151f3a", feather: "#f3d995", beak: "#a9c3d4", beakTip: "#6f8ea3", legs: "#4a5560", beakLength: 25, beakSize: 7, neck: 13, width: 19, height: 50, head: 13.5, eye: "#7fc4e8" },
  Eider: { coat: "#e77fa6", trim: "#a4466d", feather: "#f7f4ea", beak: "#8f9d5a", beakTip: "#6c7843", legs: "#8f9d5a", beakLength: 18, beakSize: 8, neck: 0, width: 27, height: 43, head: 17, eye: "#1a1a1a" },
  Petrel: { coat: "#86b83c", trim: "#527a1c", feather: "#4a4f5e", beak: "#23252e", beakTip: "#4a4f5e", legs: "#23252e", beakLength: 10, beakSize: 5, neck: 0, width: 17, height: 36, head: 14, eye: "#f0ece0" },
};

/** The colour of a bird's coat, for everything else that belongs to it. */
export const coatOf = (bird: number): string => LOOKS[BIRDS[bird] ?? "Gull"].coat;

/** How high the middle of a bird's head is, and how big it is. */
export function headOf(bird: number): { up: number; size: number } {
  const { height, neck, head } = LOOKS[BIRDS[bird] ?? "Gull"];
  return { up: height - 1 + neck + head * 0.72, size: head };
}

export type Pose = {
  /** Where the bird looks: 0 is right, a quarter turn is towards us. */
  yaw: number;
  /** How far through a pair of steps it is, in radians. */
  stride: number;
  /** 0 standing still, 1 walking. */
  walking: number;
  /** Seconds, for breathing and blinking. */
  time: number;
};

/** Draws a bird with (0, 0) on the ground between its feet. */
export function drawBird(brush: Brush, bird: number, pose: Pose): void {
  const name = BIRDS[bird] ?? "Gull";
  const look = LOOKS[name];
  const { yaw, stride, walking, time } = pose;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);

  // From the bird's own directions to the screen: `ahead` of it, to its `side`,
  // and `up`. Distances away from us look about half as long.
  const at = (ahead: number, side: number, up: number): [number, number] => [
    ahead * cos - side * sin,
    (ahead * sin + side * cos) * 0.52 - up,
  ];

  const bob = Math.abs(Math.cos(stride)) * 3.5 * walking + Math.sin(time * 2 + bird) * 0.7;
  const roll = Math.sin(stride) * 0.075 * walking;
  const { width, height } = look;

  brush.save();
  brush.lineCap = "round";
  brush.lineJoin = "round";
  ellipse(brush, 3, 2, width + 7, 10, "rgb(8 12 26 / 0.42)");

  // Feet stay on the ground. Everything above them sways.
  for (const side of [-1, 1]) {
    const swing = Math.sin(stride) * side;
    const lift = Math.max(0, Math.cos(stride) * side) * 6 * walking;
    const ahead = swing * 9 * walking;
    const [fx, fy] = at(ahead + 2, side * 7.5, lift);
    line(brush, [...at(0, side * 6, 14 + bob), fx, fy], look.legs, 4.5);
    const toe = (turn: number, long: number) => at(ahead + 2 + Math.cos(turn) * long, side * 7.5 + Math.sin(turn) * long, lift);
    shape(brush, [fx, fy, ...toe(-0.6, 11), ...toe(0, 12), ...toe(0.6, 11)], look.legs);
    line(brush, [fx, fy, ...toe(-0.6, 11), ...toe(0, 12), ...toe(0.6, 11), fx, fy], shade(look.legs, -45), 1.2);
  }

  brush.rotate(roll);
  brush.translate(0, -bob);

  const tail = () => {
    const [x, y] = at(-width * 0.7, 0, 17);
    const [tx, ty] = at(-width * 1.42, 0, 13);
    const [lx, ly] = at(-width * 1.2, -7, 13);
    const [rx, ry] = at(-width * 1.2, 7, 13);
    shape(brush, [x, y - 6, lx, ly, tx, ty, rx, ry, x, y + 4], shade(look.feather, -28));
    line(brush, [lx, ly, tx, ty, rx, ry], "rgb(14 18 32 / 0.55)", 1.5);
  };

  // A wing in a sleeve, with feather tips. It swings against the legs.
  const wing = (side: number) => {
    const swing = -Math.sin(stride) * side * 9 * walking;
    const [x, y] = at(-1, side * width * 0.8, height * 0.8);
    const holds = side === 1; // the lantern wing stays out in front
    const [hx, hy] = holds ? at(9, width * 1.12, height * 0.42) : at(swing - 2, side * width * 1.16, 15);
    const [ex, ey] = holds ? at(2, width * 1.25, height * 0.5) : at(swing * 0.4 - 3, side * width * 1.3, height * 0.46);
    const arm = new Path2D();
    arm.moveTo(x, y);
    arm.quadraticCurveTo(ex, ey, hx, hy);
    brush.strokeStyle = "#141a2c";
    brush.lineWidth = 14.5;
    brush.stroke(arm);
    ellipse(brush, hx, hy, 6.8, 6.8, "#141a2c");
    ellipse(brush, hx, hy + 0.8, 5.4, 5.6, look.feather);
    brush.strokeStyle = look.coat;
    brush.lineWidth = 11.5;
    brush.stroke(arm);
    brush.strokeStyle = "rgb(255 255 255 / 0.2)";
    brush.lineWidth = 3;
    brush.save();
    brush.translate(-2, -2);
    brush.stroke(arm);
    brush.restore();
    ellipse(brush, hx, hy - 1.5, 6.3, 3.8, look.trim);
    if (holds) {
      brush.save();
      brush.translate(hx, hy + 14);
      brush.rotate(Math.sin(stride * 2) * 0.16 * walking - roll);
      lantern(brush, 0, 0, 0.95);
      brush.restore();
    }
  };

  // Paint from far to near. Which side is far depends on where the bird looks.
  const nearSide = cos >= 0 ? 1 : -1;
  if (sin > -0.15) tail();
  wing(-nearSide);
  coat(brush, look, at, sin, stride * walking);
  if (sin <= -0.15) tail();
  wing(nearSide);
  head(brush, name, look, at, yaw, time + bird * 1.7);
  brush.restore();
}

type At = (ahead: number, side: number, up: number) => [number, number];

function coat(brush: Brush, look: Look, at: At, sin: number, sway: number): void {
  const { width, height } = look;
  const top = -height;
  const hem = -11;
  const flare = width * 1.12;
  const lean = Math.sin(sway) * 2;
  const outline = new Path2D();
  outline.moveTo(-width * 0.55, top + 2);
  outline.bezierCurveTo(-width * 1.02, top + 9, -width * 1.06, top + height * 0.5, -flare + lean, hem);
  outline.quadraticCurveTo(lean, hem + 13, flare + lean, hem);
  outline.bezierCurveTo(width * 1.06, top + height * 0.5, width * 1.02, top + 9, width * 0.55, top + 2);
  outline.quadraticCurveTo(0, top - 7, -width * 0.55, top + 2);

  brush.lineWidth = 4.5;
  brush.strokeStyle = "#141a2c";
  brush.stroke(outline);
  const cloth = brush.createLinearGradient(-width, top, width, hem);
  cloth.addColorStop(0, shade(look.coat, 34));
  cloth.addColorStop(0.45, look.coat);
  cloth.addColorStop(1, shade(look.coat, -52));
  brush.fillStyle = cloth;
  brush.fill(outline);

  brush.save();
  brush.clip(outline);
  // A wide hem, wet and shiny like real oilskin.
  brush.strokeStyle = look.trim;
  brush.lineWidth = 7;
  brush.beginPath();
  brush.moveTo(-flare + lean, hem);
  brush.quadraticCurveTo(lean, hem + 13, flare + lean, hem);
  brush.stroke();
  brush.strokeStyle = "rgb(255 255 255 / 0.4)";
  brush.lineWidth = 3.5;
  brush.beginPath();
  brush.moveTo(-width * 0.62, top + 9);
  brush.quadraticCurveTo(-width * 0.92, top + height * 0.4, -width * 0.84, hem - 9);
  brush.stroke();
  for (const fold of [-0.35, 0.3, 0.62]) {
    line(brush, [fold * width, hem - 13, fold * flare * 1.05 + lean, hem + 5], "rgb(12 16 32 / 0.2)", 2.4);
  }

  if (sin > -0.2) {
    // The front opening with its wooden toggles, on the side the bird faces.
    const x = (up: number) => at(width * 1.02, 0, up)[0];
    const seam: number[] = [];
    for (let up = height - 4; up >= 4; up -= 6) seam.push(x(up) * (1 - (up / height) * 0.25), -up);
    line(brush, seam, "rgb(12 16 32 / 0.5)", 2.4);
    for (let i = 0; i < 3; i++) {
      const up = height * (0.74 - i * 0.21);
      const bx = x(up) * (1 - (up / height) * 0.25);
      const wide = 2 + 5 * Math.max(0.25, sin);
      line(brush, [bx - wide, -up, bx + wide, -up], "#3a2716", 4.4);
      line(brush, [bx - wide, -up - 0.6, bx + wide, -up - 0.6], "#e6c48c", 2.6);
    }
  } else {
    line(brush, [0, top + 10, lean * 0.5, hem + 4], "rgb(12 16 32 / 0.28)", 2.4);
  }
  brush.restore();
}

function head(brush: Brush, name: string, look: Look, at: At, yaw: number, time: number): void {
  const { neck, height, head: size, feather } = look;
  const sin = Math.sin(yaw);
  const ink = "#141a2c";
  const base = height - 1;
  const [cx, cy] = at(3 + neck * 0.12, 0, base + neck + size * 0.72);

  // Neck and collar.
  if (neck > 6) {
    const bend = at(neck * (name === "Heron" ? -0.34 : 0.1), 0, base + neck * 0.5);
    for (const [colour, wide] of [[ink, size * 1.12 + 4], [feather, size * 1.12]] as const) {
      brush.strokeStyle = colour;
      brush.lineWidth = wide;
      brush.beginPath();
      brush.moveTo(...at(0, 0, base - 2));
      brush.quadraticCurveTo(...bend, cx, cy);
      brush.stroke();
    }
  }
  ellipse(brush, 0, -base + 1, look.width * 0.72 + 2, 8.5, ink);
  ellipse(brush, 0, -base, look.width * 0.72, 7, look.trim);
  if (neck <= 6) ellipse(brush, cx * 0.5, -base - 2, size * 0.72, 6, feather);
  else ellipse(brush, 0, -base - 1.5, size * 0.66, 4.5, feather);

  const beak = () => drawBeak(brush, name, look, at, cx, cy, sin);
  const crest = () => {
    if (name === "Heron") {
      for (const [back, side] of [[27, -2], [32, 2]] as const) {
        const [bx, by] = at(-size * 0.6, 0, 5);
        const [ex, ey] = at(-back, side, 0);
        brush.strokeStyle = "#20242e";
        brush.lineWidth = 3.2;
        brush.beginPath();
        brush.moveTo(cx + bx, cy + by);
        brush.quadraticCurveTo(cx + (bx + ex) / 2, cy + by - 3, cx + ex, cy + ey + 5);
        brush.stroke();
      }
    }
    if (name === "Cormorant" || name === "Pelican") {
      for (const lift of [-0.2, 0.2, 0.6]) {
        const [bx, by] = at(-size * 0.7, 0, size * 0.5);
        const [ex, ey] = at(-size * 1.4, (lift - 0.2) * 16, size * (0.35 + lift));
        line(brush, [cx + bx, cy + by, cx + ex, cy + ey], shade(feather, name === "Pelican" ? -40 : 20), 2.6);
      }
    }
  };

  if (sin < -0.2) beak();
  else crest();

  ellipse(brush, cx, cy, size + 2.2, size * 0.96 + 2.2, ink);
  const skull = new Path2D();
  skull.ellipse(cx, cy, size, size * 0.96, 0, 0, Math.PI * 2);
  const light = brush.createRadialGradient(cx - size * 0.4, cy - size * 0.5, 1, cx, cy, size * 1.25);
  light.addColorStop(0, shade(feather, 40));
  light.addColorStop(0.55, feather);
  light.addColorStop(1, shade(feather, -48));
  brush.fillStyle = light;
  brush.fill(skull);

  // Markings sit on the round head, so they turn with it and get cut by its edge.
  // `turn` is how far around from the beak, `lift` how far up from the middle.
  brush.save();
  brush.clip(skull);
  const mark = (turn: number, lift: number, radius: number, colour: string, squash = 1) => {
    const flat = Math.cos(lift);
    const depth = flat * Math.sin(yaw + turn) * 0.87 + Math.sin(lift) * 0.5;
    if (depth < -0.25) return;
    const [mx, my] = at(size * flat * Math.cos(turn), size * flat * Math.sin(turn), size * Math.sin(lift));
    ellipse(brush, cx + mx, cy + my, radius * (0.55 + 0.45 * Math.max(0, depth)), radius * squash, colour);
  };
  if (name === "Puffin") for (const side of [-1, 1]) mark(side * 0.72, -0.08, size * 0.74, "#fbfaf4", 1.05);
  if (name === "Heron") for (const side of [-1, 1]) mark(side * 1.3, 0.75, size * 0.55, "#20242e", 0.55);
  if (name === "Tern") ellipse(brush, cx + at(-3, 0, 0)[0], cy - size * 0.62, size * 1.08, size * 0.66, "#17191f");
  if (name === "Eider") {
    ellipse(brush, cx + at(1, 0, 0)[0], cy - size * 0.78, size * 0.92, size * 0.56, "#17191f");
    for (const side of [-1, 1]) mark(side * 2.2, -0.1, size * 0.6, "#a9cf9b", 0.8);
  }
  if (name === "Gannet") for (const side of [-1, 1]) mark(side * 0.35, 0.05, size * 0.42, "#2b3140", 0.7);
  if (name === "Cormorant") mark(0, -0.55, size * 0.75, "#f0c24a", 0.8);
  if (name === "Petrel") mark(0, -0.5, size * 0.7, "#777d8e", 0.7);
  if (name === "Pelican") for (const side of [-1, 1]) mark(side * 0.62, 0.12, size * 0.56, "#f4b8a0", 0.9);
  brush.restore();

  // Eyes, with a blink every few seconds.
  const blink = time % 4.3 < 0.13;
  const open = Math.min(6.2, size * 0.36);
  for (const side of [-1, 1]) {
    const turn = side * 0.78;
    if (Math.sin(yaw + turn) < -0.28) continue;
    const [ex, ey] = at(size * 0.8 * Math.cos(turn), size * 0.8 * Math.sin(turn), size * 0.24);
    const x = cx + ex;
    const y = cy + ey - 1;
    if (blink) {
      line(brush, [x - 4, y, x + 4, y], ink, 2.4);
      continue;
    }
    ellipse(brush, x, y, open + 1.3, open * 1.1 + 1.3, ink);
    ellipse(brush, x, y, open, open * 1.1, look.eye === "#1a1a1a" ? "#ffffff" : look.eye);
    const [px, py] = at(1.7, 0, 0);
    ellipse(brush, x + px, y + py, open * 0.56, open * 0.64, "#0d0f16");
    ellipse(brush, x + px - 1.3, y + py - 1.7, 1.3, 1.4, "#ffffff");
  }

  if (sin >= -0.2) beak();
  else crest();
}

function drawBeak(brush: Brush, name: string, look: Look, at: At, cx: number, cy: number, sin: number): void {
  const { head: size, beakLength: long, beakSize: thick } = look;
  const [bx, by] = at(size * 0.72, 0, -size * 0.12);
  // The tip drops a little, so a beak that points at us still has a length, and
  // one that points straight away stays hidden behind the head.
  const drop = 3 + (Math.max(0, sin) * 0.22 + Math.max(0, -sin - 0.75) * 2) * long;
  const [tx, ty] = at(size * 0.72 + long, 0, -size * 0.12 - drop);
  const far = Math.hypot(tx - bx, ty - by) || 1;
  const nx = -(ty - by) / far;
  const ny = (tx - bx) / far;
  const x = (along: number, across: number) => cx + bx + (tx - bx) * along + nx * across * thick;
  const y = (along: number, across: number) => cy + by + (ty - by) * along + ny * across * thick;

  if (name === "Pelican") {
    // The pouch hangs below the beak.
    const pouch = new Path2D();
    pouch.moveTo(x(0, 0), y(0, 0));
    pouch.quadraticCurveTo(x(0.4, 0), y(0.4, 0) + 21, x(0.95, 0), y(0.95, 0));
    pouch.closePath();
    brush.strokeStyle = "#141a2c";
    brush.lineWidth = 3.5;
    brush.stroke(pouch);
    brush.fillStyle = "#f7c06a";
    brush.fill(pouch);
  }

  const bulge = name === "Puffin" ? 0.95 : name === "Eider" ? 0.75 : 0.55;
  const path = new Path2D();
  path.moveTo(x(0, -1), y(0, -1));
  path.quadraticCurveTo(x(0.6, -bulge), y(0.6, -bulge), x(1, 0), y(1, 0));
  path.quadraticCurveTo(x(0.6, bulge), y(0.6, bulge), x(0, 1), y(0, 1));
  path.closePath();
  brush.strokeStyle = "#141a2c";
  brush.lineWidth = 3.6;
  brush.stroke(path);
  brush.fillStyle = look.beak;
  brush.fill(path);

  brush.save();
  brush.clip(path);
  if (name === "Puffin") {
    line(brush, [x(0.1, -1.3), y(0.1, -1.3), x(0.1, 1.3), y(0.1, 1.3)], "#4d5a72", 6);
    line(brush, [x(0.34, -1.3), y(0.34, -1.3), x(0.34, 1.3), y(0.34, 1.3)], look.beakTip, 3);
    line(brush, [x(0.66, -1.3), y(0.66, -1.3), x(0.66, 1.3), y(0.66, 1.3)], look.beakTip, 2);
  } else {
    line(brush, [x(0.8, -1.3), y(0.8, -1.3), x(0.8, 1.3), y(0.8, 1.3), x(1.1, 0), y(1.1, 0)], look.beakTip, Math.max(4, long * 0.2));
  }
  line(brush, [x(0, -0.6), y(0, -0.6), x(0.8, -0.35), y(0.8, -0.35)], "rgb(255 255 255 / 0.35)", 2);
  brush.restore();
  line(brush, [x(0.02, 0.15), y(0.02, 0.15), x(0.86, 0.08), y(0.86, 0.08)], "rgb(20 16 24 / 0.6)", 1.5);
}

/** Make a "#rrggbb" colour lighter or darker. */
function shade(colour: string, by: number): string {
  const parts = [1, 3, 5].map((i) => {
    const value = Number.parseInt(colour.slice(i, i + 2), 16) + by;
    return Math.max(0, Math.min(255, value));
  });
  return `rgb(${parts.join(" ")})`;
}
