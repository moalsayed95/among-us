// Turns a scene into a picture. It only reads: drawing never changes the game.
import {
  BELL,
  type Box,
  BOX_PROPS,
  doorPosts,
  halfDoor,
  LIGHTHOUSE,
  placeName,
  type Point,
  ROOMS,
  ROUND_PROPS,
  WORLD,
  wallsOf,
} from "../shared/map.ts";
import { BIRDS, type Lantern, type PlayerView } from "../shared/protocol.ts";
import { drawBird } from "./art/bird.ts";
import { drawDark, lightAt } from "./art/dark.ts";
import { drawFire, drawFireGlow } from "./art/fire.ts";
import { ageOf, drawLantern, forgetLanterns } from "./art/lantern.ts";
import { drawChannels } from "./art/channels.ts";
import { type Brush, DISPLAY, FOAM, FONT, INK, LAMP, VIOLET } from "./art/brush.ts";
import { paintGround } from "./art/ground.ts";
import { BOX_PAINTERS, drawPost, ROUND_PAINTERS } from "./art/props.ts";
import { drawPorthole, drawRingSlice, drawWall, RING_TALL } from "./art/walls.ts";
import { drawBubble } from "./art/bubble.ts";
import { drawArrows, drawSparks, drawSpots, type Spot } from "./art/signs.ts";
import { drawNight, drawRain, drawWater, type View } from "./art/weather.ts";

/** What is on the island in one frame. */
export type Scene = {
  /** The newest tick, which decides where the water stands. */
  tick: number;
  players: PlayerView[];
  /** The id of your own bird. */
  you: string;
  /** For the lab: where the server last said your bird was. */
  ghost?: PlayerView;
  /** The ids of the other Wreckers, if you are one. Only their label changes. */
  fellowWreckers?: string[];
  /** Where your next jobs are. */
  spots?: Spot[];
  lanterns?: Lantern[];
  /** The false lights that lure a ship. */
  fires?: (Point & { fixed: boolean })[];
  /** What birds are saying, by id. */
  bubbles?: Map<string, string>;
  /** In a meeting everyone looks at the bell, wherever their bird is. */
  isMeeting?: boolean;
  /** How far your light reaches now, or nothing where everyone sees everything. */
  light?: number;
  /** How well the lamp burns, from 0 to 1. */
  lamp?: number;
};

/** The most of the world anyone sees at once. A bigger screen shows no more. */
const VIEW = { width: 1360, height: 765 };
// The biggest canvas an iPhone allows is about 16.7 million pixels.
const PAINT_SCALE = Math.sqrt(16_000_000 / (WORLD.width * WORLD.height));

// A little to the right of the bell, because the panel covers that side.
const MEETING_VIEW = { x: BELL.x + 190, y: BELL.y + 60 };

/** A picture of something that stands on the island, painted once. */
type Standing = {
  /** Things with a smaller y are further away, so they are drawn first. */
  y: number;
  left: number;
  top: number;
  width: number;
  height: number;
  picture: HTMLCanvasElement;
};

let ground: HTMLCanvasElement | null = null;
let standing: Standing[] = [];

// How each bird turned and walked, worked out from how it moved between frames.
type Motion = Point & { yaw: number; stride: number; walking: number };
const motions = new Map<string, Motion>();
let lastTime = 0;

export function draw(canvas: HTMLCanvasElement, scene: Scene): void {
  const brush = canvas.getContext("2d")!;
  const time = performance.now() / 1000;
  const seconds = Math.min(0.1, time - lastTime);
  lastTime = time;
  if (!ground) {
    ground = paintGround(PAINT_SCALE);
    standing = paintStanding();
  }

  // Match the canvas to the real pixels of the screen, or it looks blurry.
  const width = Math.round(canvas.clientWidth * devicePixelRatio);
  const height = Math.round(canvas.clientHeight * devicePixelRatio);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  if (width === 0 || height === 0) return;

  // From here on, draw in world units and let the canvas scale them.
  const you = scene.players.find((player) => player.id === scene.you);
  const scale = Math.max(width / VIEW.width, height / VIEW.height);
  const view = follow(scene.isMeeting ? MEETING_VIEW : you, width / scale, height / scale);
  brush.setTransform(scale, 0, 0, scale, -view.left * scale, -view.top * scale);

  brush.drawImage(
    ground,
    view.left * PAINT_SCALE,
    view.top * PAINT_SCALE,
    view.width * PAINT_SCALE,
    view.height * PAINT_SCALE,
    view.left,
    view.top,
    view.width,
    view.height,
  );
  drawWater(brush, time);
  drawChannels(brush, scene.tick, time);
  if (scene.ghost) drawGhost(brush, scene.ghost);

  const sawBefore = new Set(motions.keys());
  const things: { y: number; draw: () => void }[] = [];
  for (const thing of standing) {
    if (!isOnScreen(thing, view)) continue;
    const { left, top, width, height, picture } = thing;
    things.push({ y: thing.y, draw: () => brush.drawImage(picture, left, top, width, height) });
  }
  for (const player of scene.players) {
    const { yaw, stride, walking } = motionOf(player, seconds);
    things.push({
      y: player.y,
      draw: () => {
        brush.save();
        brush.translate(player.x, player.y);
        if (player.echo) {
          brush.globalAlpha = 0.5;
          brush.translate(0, -8 + Math.sin(time * 2.2 + player.bird) * 4);
        }
        drawBird(brush, player.bird, { yaw, stride, walking, time });
        if (player.working) drawSparks(brush, time);
        brush.restore();
      },
    });
  }
  for (const lantern of scene.lanterns ?? []) {
    // Only somebody who saw the bird a moment ago can have seen the splash.
    const age = ageOf(lantern, time, sawBefore.has(lantern.id));
    things.push({ y: lantern.y, draw: () => drawLantern(brush, lantern, age) });
  }
  const fires = scene.fires ?? [];
  for (const fire of fires) {
    things.push({ y: fire.y - 22, draw: () => drawFire(brush, fire, time, !fire.fixed) });
  }
  things.sort((a, b) => a.y - b.y);
  for (const thing of things) thing.draw();

  drawNight(brush, view, [...scene.players, ...(scene.lanterns ?? [])], time, scene.lamp ?? 1);
  drawRain(brush, view, time);
  const { light } = scene;
  if (you && light) drawDark(brush, view, you, light);
  for (const fire of fires) if (!fire.fixed) drawFireGlow(brush, fire, time);
  // Names come last, so night and walls never make them hard to read.
  for (const player of scene.players) {
    const isFellow = scene.fellowWreckers?.includes(player.id) ?? false;
    brush.globalAlpha = you && light ? lightAt(you, player, light) : 1;
    drawName(brush, player, player.id === scene.you, isFellow);
  }
  brush.globalAlpha = 1;
  for (const player of scene.players) {
    const text = scene.bubbles?.get(player.id);
    if (text) drawBubble(brush, player, text);
  }
  const spots = scene.spots ?? [];
  drawSpots(brush, spots, you, time);
  if (you) drawArrows(brush, spots, you, view);
  if (you && !scene.isMeeting) drawPlace(brush, placeName(you), view);

  forgetLanterns(scene.lanterns ?? []);

  const present = new Set(scene.players.map((player) => player.id));
  for (const id of motions.keys()) if (!present.has(id)) motions.delete(id);
}

/** Your bird is in the middle, except near the edge of the world. */
function follow(you: Point | undefined, width: number, height: number): View {
  const middle = you ?? LIGHTHOUSE;
  const clamp = (value: number, size: number, world: number) =>
    Math.max(0, Math.min(world - size, value - size / 2));
  return {
    left: clamp(middle.x, width, WORLD.width),
    top: clamp(middle.y - 30, height, WORLD.height),
    width,
    height,
  };
}

function isOnScreen({ left, top, width, height }: Standing, view: View): boolean {
  return (
    left < view.left + view.width &&
    left + width > view.left &&
    top < view.top + view.height &&
    top + height > view.top
  );
}

function motionOf(player: PlayerView, seconds: number): Motion {
  const before = motions.get(player.id);
  if (!before) {
    const motion = { x: player.x, y: player.y, yaw: Math.PI / 2, stride: 0, walking: 0 };
    motions.set(player.id, motion);
    return motion;
  }
  const dx = player.x - before.x;
  const dy = player.y - before.y;
  const distance = Math.hypot(dx, dy);
  before.x = player.x;
  before.y = player.y;

  // Ignore tiny moves: rounding and corrections should not turn a bird around.
  const moving = distance > 0.4;
  // Ease towards the goal by the same amount per second at any frame rate.
  const ease = (perSecond: number) => 1 - Math.exp(-perSecond * seconds);
  before.walking += (Number(moving) - before.walking) * ease(12);
  if (moving) {
    // Steps follow the distance and not the time, so feet do not slide.
    before.stride += Math.min(distance, 30) * 0.085;
    const turn = Math.atan2(dy, dx) - before.yaw;
    before.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * ease(14);
  }
  return before;
}

/** Paint everything that stands on the island into pictures of its own. */
function paintStanding(): Standing[] {
  const pictures: Standing[] = [];
  /** `up` is how far a thing rises above its footprint. */
  const add = (y: number, at: Box, up: number, paint: (brush: Brush) => void) => {
    const edge = 34; // room for lids, ropes and shadows that stick out
    const left = at.x - at.width / 2 - edge;
    const top = at.y - at.height / 2 - up - edge;
    const width = at.width + 2 * edge;
    const height = at.height + up + 2 * edge;
    const picture = document.createElement("canvas");
    picture.width = Math.ceil(width * PAINT_SCALE);
    picture.height = Math.ceil(height * PAINT_SCALE);
    const brush = picture.getContext("2d")!;
    brush.setTransform(PAINT_SCALE, 0, 0, PAINT_SCALE, -left * PAINT_SCALE, -top * PAINT_SCALE);
    brush.lineCap = "round";
    brush.lineJoin = "round";
    paint(brush);
    // The picture is rounded up to whole pixels, so its size in the world is too.
    pictures.push({
      y,
      left,
      top,
      width: picture.width / PAINT_SCALE,
      height: picture.height / PAINT_SCALE,
      picture,
    });
  };

  for (const prop of ROUND_PROPS) {
    const footprint = { x: prop.x, y: prop.y, width: prop.radiusX * 2, height: prop.radiusY * 2 };
    const up = { mast: 230, lamp: 170, tank: 100 }[prop.kind as string] ?? 110;
    add(prop.y, footprint, up, (brush) => ROUND_PAINTERS[prop.kind](brush, prop));
  }
  for (const prop of BOX_PROPS) {
    // Something long and thin starts at its far end, or it would cover a bird
    // that stands beside it.
    const y = prop.height > prop.width ? prop.y - prop.height / 2 : prop.y;
    add(y, prop, prop.kind === "stove" ? 170 : 100, (brush) => BOX_PAINTERS[prop.kind](brush, prop));
  }
  for (const room of ROOMS) {
    for (const wall of wallsOf(room)) {
      const flat = wall.side === "north" || wall.side === "south";
      const y = flat ? wall.y : wall.y - wall.height / 2;
      add(y, wall, 80, (brush) => drawWall(brush, wall, room));
    }
  }
  paintLighthouse(add);
  return pictures;
}

function paintLighthouse(
  add: (y: number, at: Box, up: number, paint: (brush: Brush) => void) => void,
): void {
  const { x, y, radiusX, radiusY, thickness, doors } = LIGHTHOUSE;
  // The wall runs from the end of each door to the start of the next one.
  const sorted = [...doors].sort((a, b) => a - b);
  sorted.forEach((door, i) => {
    const next = sorted[i + 1] ?? sorted[0]! + Math.PI * 2;
    const from = door + halfDoor(LIGHTHOUSE, door);
    const to = next - halfDoor(LIGHTHOUSE, next);
    const slices = Math.round((to - from) / 0.16);
    for (let j = 0; j < slices; j++) {
      const start = from + ((to - from) * j) / slices;
      const end = from + ((to - from) * (j + 1)) / slices;
      const middle = (start + end) / 2;
      const at = {
        x: x + Math.cos(middle) * (radiusX + thickness / 2),
        y: y + Math.sin(middle) * (radiusY + thickness / 2),
        width: 80,
        height: 80,
      };
      add(at.y, at, RING_TALL, (brush) => {
        drawRingSlice(brush, start, end + 0.006); // overlap a little to hide the seam
        if (middle > Math.PI && j % 3 === 1) drawPorthole(brush, middle, j % 2 === 0);
      });
    }
  });
  for (const post of doorPosts(LIGHTHOUSE)) {
    const footprint = { x: post.x, y: post.y, width: post.radiusX * 2, height: post.radiusY * 2 };
    const up = post.y < y ? RING_TALL + 8 : 56; // as tall as the wall it ends
    add(post.y + 2, footprint, up + 20, (brush) => drawPost(brush, post, up));
  }
}

function drawGhost(brush: Brush, { x, y }: Point): void {
  brush.strokeStyle = "#ffffff";
  brush.lineWidth = 4;
  brush.setLineDash([9, 7]);
  brush.beginPath();
  brush.ellipse(x, y, 34, 17, 0, 0, Math.PI * 2);
  brush.stroke();
  brush.setLineDash([]);
}

function drawName(brush: Brush, player: PlayerView, isYou: boolean, isFellow: boolean): void {
  const name = BIRDS[player.bird] ?? "Bird";
  brush.font = `800 19px ${FONT}`;
  brush.textAlign = "center";
  brush.lineJoin = "round";
  brush.lineWidth = 5;
  brush.strokeStyle = INK;
  brush.fillStyle = isYou ? LAMP : isFellow ? VIOLET : FOAM;
  const label = isFellow ? `${name} (Wrecker)` : name;
  brush.strokeText(label, player.x, player.y + 30);
  brush.fillText(label, player.x, player.y + 30);
}

function drawPlace(brush: Brush, name: string, view: View): void {
  brush.font = `400 26px ${DISPLAY}`;
  brush.textAlign = "center";
  brush.lineWidth = 7;
  brush.strokeStyle = INK;
  brush.fillStyle = FOAM;
  const x = view.left + view.width / 2;
  const y = view.top + 40;
  brush.strokeText(name, x, y);
  brush.fillText(name, x, y);
}
