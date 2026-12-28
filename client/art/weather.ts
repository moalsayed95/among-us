// What moves on its own: surf, rain, lamplight and the great beam.
import { LIGHTHOUSE, type Point, ROOMS, ROUND_PROPS, TIDE_POOLS, WORLD } from "../../shared/map.ts";
import { type Brush, dice, ellipse } from "./brush.ts";
import { coastline } from "./ground.ts";
import { RING_TALL, TALL } from "./walls.ts";

/** The part of the world on screen, in world units. */
export type View = { left: number; top: number; width: number; height: number };

type Light = { x: number; y: number; radius: number; strength: number };

/** Every lamp that never moves. */
const LAMPS: Light[] = [
  { x: LIGHTHOUSE.x, y: LIGHTHOUSE.y - 40, radius: 520, strength: 1 },
  ...ROOMS.map((room) => ({ x: room.x, y: room.y - 20, radius: room.width * 0.86, strength: 0.95 })),
  ...ROUND_PROPS.filter((prop) => prop.kind === "lantern post").map((post) => ({
    x: post.x + 18,
    y: post.y - 40,
    radius: 230,
    strength: 0.85,
  })),
];

let surf: Path2D[] | null = null;
let openSea: Path2D | null = null;
let openSky: Path2D | null = null;

export function drawWater(brush: Brush, time: number): void {
  surf ??= [58, 76, 98].map(coastline);
  if (!openSea) {
    // The whole world with the island cut out, so foam never runs over the grass.
    openSea = new Path2D();
    openSea.rect(0, 0, WORLD.width, WORLD.height);
    openSea.addPath(coastline(50));
  }
  brush.save();
  brush.clip(openSea, "evenodd");
  // Each line of foam slides in towards the rocks, then starts again further out.
  for (const [i, path] of surf.entries()) {
    const wave = (time * 0.16 + i / surf.length) % 1;
    brush.save();
    // On the south side the water starts below the cliff, so the foam does too.
    brush.translate(0, 30 + Math.sin(time * 0.9 + i * 2) * 4);
    brush.strokeStyle = `rgb(226 244 240 / ${0.62 - i * 0.16 + Math.sin(wave * Math.PI) * 0.16})`;
    brush.lineWidth = 9 - i * 2.4;
    brush.setLineDash(i === 0 ? [90, 14, 40, 22] : [70 - i * 14, 60, 24, 74]);
    brush.lineDashOffset = time * (i % 2 ? 11 : -8) + i * 50;
    brush.stroke(path);
    brush.restore();
  }
  brush.restore();
  for (const pool of TIDE_POOLS) {
    for (const start of [0, 0.5]) {
      const grow = (time * 0.32 + start + pool.x * 0.01) % 1;
      brush.strokeStyle = `rgb(222 246 240 / ${(1 - grow) * 0.4})`;
      brush.lineWidth = 2;
      brush.beginPath();
      brush.ellipse(pool.x + 14, pool.y + 4, pool.radiusX * 0.62 * grow, pool.radiusY * 0.62 * grow, 0, 0, Math.PI * 2);
      brush.stroke();
    }
  }
}

// The night is a small picture that is multiplied with the scene. Light has no
// sharp edges, so a sixth of the size is plenty and costs almost nothing.
const SMALL = 1 / 6;
let nightBrush: Brush | null = null;

export function drawNight(brush: Brush, view: View, carried: Point[], time: number, lamp: number): void {
  nightBrush ??= document.createElement("canvas").getContext("2d")!;
  const night = nightBrush;
  const width = Math.ceil(view.width * SMALL);
  const height = Math.ceil(view.height * SMALL);
  if (night.canvas.width !== width || night.canvas.height !== height) {
    night.canvas.width = width;
    night.canvas.height = height;
  }
  night.setTransform(1, 0, 0, 1, 0, 0);
  night.globalCompositeOperation = "source-over";
  night.fillStyle = "#6c82ae";
  night.fillRect(0, 0, width, height);
  night.setTransform(SMALL, 0, 0, SMALL, -view.left * SMALL, -view.top * SMALL);
  night.globalCompositeOperation = "lighter";
  for (const lamp of LAMPS) glow(night, lamp, view, time);
  for (const { x, y } of carried) glow(night, { x, y: y - 24, radius: 190, strength: 0.6 }, view, time);
  // A well-fed lamp throws a stronger beam.
  const power = 0.35 + 0.65 * lamp;
  beam(night, time, `rgb(150 132 84 / ${0.95 * power})`, "rgb(150 132 84 / 0)");

  brush.save();
  brush.globalCompositeOperation = "multiply";
  brush.drawImage(night.canvas, view.left, view.top, view.width, view.height);
  // Then a little light in the air itself, which brightens instead of darkens.
  brush.globalCompositeOperation = "screen";
  const air = brush.createRadialGradient(LIGHTHOUSE.x, 800, 8, LIGHTHOUSE.x, 800, 210);
  air.addColorStop(0, "rgb(255 226 140 / 0.75)");
  air.addColorStop(0.25, "rgb(255 206 110 / 0.28)");
  air.addColorStop(1, "rgb(255 190 90 / 0)");
  brush.fillStyle = air;
  brush.fillRect(LIGHTHOUSE.x - 210, 590, 420, 420);
  beam(brush, time, `rgb(255 236 170 / ${0.3 * power})`, "rgb(255 236 170 / 0)");
  brush.restore();
}

function glow(night: Brush, { x, y, radius, strength }: Light, view: View, time: number): void {
  if (x + radius < view.left || x - radius > view.left + view.width) return;
  if (y + radius < view.top || y - radius > view.top + view.height) return;
  const flicker = strength * (0.96 + 0.04 * Math.sin(time * 7 + x));
  // Lamplight is warm: mostly red, less green, hardly any blue.
  const colour = (power: number) =>
    `rgb(${168 * power * flicker} ${128 * power * flicker} ${50 * power * flicker})`;
  night.save();
  night.translate(x, y);
  night.scale(1, 0.74);
  const light = night.createRadialGradient(0, 0, 0, 0, 0, radius);
  light.addColorStop(0, colour(1));
  light.addColorStop(0.45, colour(0.62));
  light.addColorStop(1, "rgb(0 0 0)");
  night.fillStyle = light;
  night.beginPath();
  night.arc(0, 0, radius, 0, Math.PI * 2);
  night.fill();
  night.restore();
}

/** Two beams, opposite each other, once around every 16 seconds. */
function beam(brush: Brush, time: number, near: string, far: string): void {
  const reach = 2300;
  brush.save();
  brush.translate(LIGHTHOUSE.x, LIGHTHOUSE.y - 100);
  brush.scale(1, 0.74);
  brush.rotate((time / 16) * Math.PI * 2);
  for (const side of [1, -1]) {
    // Many thin beams inside each other make the soft edge.
    for (let spread = 0.03; spread < 0.2; spread += 0.024) {
      const light = brush.createLinearGradient(0, 0, reach * side, 0);
      light.addColorStop(0, near);
      light.addColorStop(1, far);
      brush.globalAlpha = 0.14;
      brush.fillStyle = light;
      brush.beginPath();
      brush.moveTo(0, -14);
      brush.lineTo(reach * side, -reach * spread);
      brush.lineTo(reach * side, reach * spread);
      brush.lineTo(0, 14);
      brush.fill();
    }
  }
  brush.restore();
}

export function drawRain(brush: Brush, view: View, time: number): void {
  // Each drop has its own fixed path and only the time moves it, so there is
  // nothing to store or update. Drops belong to the world, not to the screen:
  // when the camera moves, they stay behind like everything else.
  if (!openSky) {
    // We can look into the rooms, but they do have roofs. Keep the rain out.
    openSky = new Path2D();
    openSky.rect(0, 0, WORLD.width, WORLD.height);
    for (const { x, y, width, height } of ROOMS) {
      openSky.rect(x - width / 2, y - height / 2 - TALL, width, height + TALL);
    }
    const { x, y, radiusX, radiusY } = LIGHTHOUSE;
    openSky.moveTo(x + radiusX, y);
    openSky.ellipse(x, y, radiusX, radiusY, 0, 0, Math.PI);
    openSky.lineTo(x - radiusX, y - RING_TALL);
    openSky.ellipse(x, y - RING_TALL, radiusX, radiusY, 0, Math.PI, Math.PI * 2);
    openSky.closePath();
  }
  const roll = dice(97);
  const wrap = (value: number, from: number, size: number) => from + ((((value - from) % size) + size) % size);
  brush.save();
  brush.clip(openSky, "evenodd");
  brush.lineCap = "round";
  for (let i = 0; i < 150; i++) {
    const near = roll(0.5, 1);
    const x = wrap(roll(0, WORLD.width) + time * 330 * near, view.left, view.width);
    const y = wrap(roll(0, WORLD.height) + time * 1150 * near, view.top, view.height);
    brush.strokeStyle = `rgb(206 226 244 / ${0.26 * near})`;
    brush.lineWidth = 1.7 * near;
    brush.beginPath();
    brush.moveTo(x, y);
    brush.lineTo(x - 9 * near, y - 32 * near);
    brush.stroke();
  }
  for (let i = 0; i < 46; i++) {
    const life = (time * 2.2 + roll()) % 1;
    const x = wrap(roll(0, WORLD.width), view.left, view.width);
    const y = wrap(roll(0, WORLD.height), view.top, view.height);
    ellipse(brush, x, y, 1.4, 1, `rgb(220 236 248 / ${0.5 * (1 - life)})`);
    brush.strokeStyle = `rgb(220 236 248 / ${0.36 * (1 - life)})`;
    brush.lineWidth = 1.2;
    brush.beginPath();
    brush.ellipse(x, y, 9 * life, 4.5 * life, 0, 0, Math.PI * 2);
    brush.stroke();
  }
  brush.restore();
}
