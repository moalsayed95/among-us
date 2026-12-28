// Turns a scene into a picture. It only reads: drawing never changes the game.
import { BIRDS, type PlayerView } from "../shared/protocol.ts";
import {
  type Box,
  COTTAGE,
  ISLAND,
  LIGHTHOUSE,
  OIL_STORE,
  ROCKS,
  type Round,
  WALLS,
  WORLD,
} from "../shared/world.ts";

/** What is on the island in one frame. */
export type Scene = {
  players: PlayerView[];
  /** The id of your own bird. */
  you: string;
  /** For the lab: where the server last said your bird was. */
  ghost?: PlayerView;
  /** The ids of the other Wreckers, if you are one. Only their label changes. */
  fellowWreckers?: string[];
};

type Look = {
  body: string;
  belly: string;
  beak: string;
  beakLength: number;
  neck: number;
  width: number;
};

// One look per bird, in the same order as BIRDS. Shape differs as well as
// colour, so players can tell each other apart without relying on colour.
const LOOKS: Look[] = [
  { body: "#2b3440", belly: "#ffffff", beak: "#ff7b2e", beakLength: 15, neck: 0, width: 21 },
  { body: "#86a5c8", belly: "#dfe9f3", beak: "#ffc93c", beakLength: 30, neck: 26, width: 16 },
  { body: "#f7f7f2", belly: "#ffffff", beak: "#ffb703", beakLength: 14, neck: 3, width: 20 },
  { body: "#f3b6a5", belly: "#ffe3da", beak: "#ff8c42", beakLength: 38, neck: 10, width: 24 },
  { body: "#1d6f6a", belly: "#2f938c", beak: "#e9d8a6", beakLength: 22, neck: 18, width: 17 },
  { body: "#dfe7ee", belly: "#ffffff", beak: "#e63946", beakLength: 20, neck: 0, width: 15 },
  { body: "#4a2545", belly: "#ffffff", beak: "#ff4d3d", beakLength: 32, neck: 2, width: 20 },
  { body: "#ffe08a", belly: "#fffdf2", beak: "#7fa8c9", beakLength: 24, neck: 14, width: 19 },
  { body: "#7b5236", belly: "#c99b72", beak: "#a7b86c", beakLength: 13, neck: 0, width: 26 },
  { body: "#5b5f97", belly: "#b8b8ff", beak: "#22223b", beakLength: 10, neck: 0, width: 17 },
];

// Which way each bird faces, worked out from how it moved between frames.
const lastSeen = new Map<string, { x: number; facing: 1 | -1 }>();

export function draw(canvas: HTMLCanvasElement, scene: Scene): void {
  const context = canvas.getContext("2d")!;

  // Match the canvas to the real pixels of the screen, or it looks blurry.
  const width = Math.round(canvas.clientWidth * devicePixelRatio);
  const height = Math.round(canvas.clientHeight * devicePixelRatio);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }

  // From here on, draw in world units and let the canvas scale them to fit.
  const scale = Math.min(width / WORLD.width, height / WORLD.height);
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.fillStyle = "#0c2b36";
  context.fillRect(0, 0, width, height);
  context.setTransform(
    scale,
    0,
    0,
    scale,
    (width - WORLD.width * scale) / 2,
    (height - WORLD.height * scale) / 2,
  );

  drawIsland(context);
  if (scene.ghost) {
    const { x, y } = scene.ghost;
    context.strokeStyle = "#ffffff";
    context.lineWidth = 4;
    context.setLineDash([9, 7]);
    context.beginPath();
    context.ellipse(x, y, 30, 15, 0, 0, Math.PI * 2);
    context.stroke();
    context.setLineDash([]);
  }

  // Things lower on the screen are closer to us, so draw them last.
  const things = scene.players.map((player) => ({
    y: player.y,
    draw: () => {
      const isFellow = scene.fellowWreckers?.includes(player.id) ?? false;
      drawBird(context, player, player.id === scene.you, isFellow);
    },
  }));
  things.push({ y: LIGHTHOUSE.y, draw: () => drawLighthouse(context) });
  things.push({ y: COTTAGE.y, draw: () => drawHouse(context, COTTAGE, "#f4f1de", "#33658a") });
  things.push({ y: OIL_STORE.y, draw: () => drawHouse(context, OIL_STORE, "#e0c9a6", "#8c3b3b") });
  for (const wall of WALLS) things.push({ y: wall.y, draw: () => drawWall(context, wall) });
  for (const rock of ROCKS) things.push({ y: rock.y, draw: () => drawRock(context, rock) });
  things.sort((a, b) => a.y - b.y);
  for (const thing of things) thing.draw();

  const present = new Set(scene.players.map((player) => player.id));
  for (const id of lastSeen.keys()) if (!present.has(id)) lastSeen.delete(id);
}

function drawIsland(context: CanvasRenderingContext2D): void {
  const { x, y, radiusX, radiusY } = ISLAND;
  // The land is drawn a little larger than the walkable area, so a bird at the
  // edge still has rock under its feet.
  ellipse(context, x, y + 16, radiusX + 78, radiusY + 62, "#17505c");
  ellipse(context, x, y + 14, radiusX + 46, radiusY + 38, "#6d6a75");
  ellipse(context, x, y, radiusX + 38, radiusY + 28, "#8f8b94");
  ellipse(context, x, y - 4, radiusX - 26, radiusY - 24, "#5d8a66");
  ellipse(context, x - 330, y + 110, 120, 46, "#6f9d74");
  ellipse(context, x + 360, y - 90, 150, 52, "#6f9d74");
  ellipse(context, x + 210, y + 200, 90, 30, "#6f9d74");
}

function drawLighthouse(context: CanvasRenderingContext2D): void {
  const { x, y, radiusX, radiusY } = LIGHTHOUSE;

  const glow = context.createRadialGradient(x, y - 262, 10, x, y - 262, 135);
  glow.addColorStop(0, "rgb(255 224 130 / 0.75)");
  glow.addColorStop(1, "rgb(255 224 130 / 0)");
  context.fillStyle = glow;
  context.fillRect(x - 135, y - 397, 270, 270);

  ellipse(context, x, y, radiusX, radiusY, "#4a5560");
  // The tower narrows as it rises. `half` is half its width at a given height.
  const half = (up: number) => 56 - up * 0.09;
  const band = (from: number, to: number, colour: string) => {
    context.fillStyle = colour;
    context.beginPath();
    context.moveTo(x - half(from), y - from);
    context.lineTo(x + half(from), y - from);
    context.lineTo(x + half(to), y - to);
    context.lineTo(x - half(to), y - to);
    context.fill();
  };
  band(0, 230, "#f4f1de");
  band(50, 100, "#d1495b");
  band(150, 200, "#d1495b");

  context.fillStyle = "#2b3440";
  context.fillRect(x - 46, y - 238, 92, 12);
  context.fillStyle = "#ffe082";
  context.fillRect(x - 26, y - 284, 52, 46);
  context.fillStyle = "#2b3440";
  context.beginPath();
  context.moveTo(x - 38, y - 284);
  context.lineTo(x, y - 324);
  context.lineTo(x + 38, y - 284);
  context.fill();
}

/** A house standing on its footprint, with a pitched roof and a lit window. */
function drawHouse(
  context: CanvasRenderingContext2D,
  { x, y, width, height }: Box,
  walls: string,
  roof: string,
): void {
  const left = x - width / 2;
  const bottom = y + height / 2;
  const eaves = bottom - 78;
  context.fillStyle = walls;
  context.fillRect(left, eaves, width, 78);

  context.fillStyle = roof;
  context.beginPath();
  context.moveTo(left - 12, eaves + 6);
  context.lineTo(left + 22, eaves - height * 0.8);
  context.lineTo(left + width - 22, eaves - height * 0.8);
  context.lineTo(left + width + 12, eaves + 6);
  context.fill();

  context.fillStyle = "#4b3a2f";
  context.fillRect(left + 24, bottom - 54, 32, 54);
  context.fillStyle = "#ffe082";
  context.fillRect(left + width - 58, bottom - 52, 34, 28);
}

function drawWall(context: CanvasRenderingContext2D, { x, y, width, height }: Box): void {
  const up = 26;
  context.fillStyle = "#5d5a66";
  context.fillRect(x - width / 2, y + height / 2 - up, width, up);
  context.fillStyle = "#b3afb8";
  context.fillRect(x - width / 2, y - height / 2 - up, width, height);
}

function drawRock(context: CanvasRenderingContext2D, { x, y, radiusX, radiusY }: Round): void {
  ellipse(context, x, y, radiusX, radiusY, "#5d5a66");
  ellipse(context, x, y - 12, radiusX * 0.9, radiusY * 0.95, "#8f8b94");
  ellipse(context, x - radiusX * 0.2, y - 18, radiusX * 0.5, radiusY * 0.45, "#b3afb8");
}

function drawBird(
  context: CanvasRenderingContext2D,
  player: PlayerView,
  isYou: boolean,
  isFellow: boolean,
): void {
  const look = LOOKS[player.bird] ?? LOOKS[0]!;
  const before = lastSeen.get(player.id);
  let facing = before?.facing ?? 1;
  // Ignore tiny moves: rounding and corrections should not turn a bird around.
  if (before && Math.abs(player.x - before.x) > 0.2) facing = player.x > before.x ? 1 : -1;
  lastSeen.set(player.id, { x: player.x, facing });

  // (0, 0) is now the ground between the bird's feet.
  context.save();
  context.translate(player.x, player.y);

  ellipse(context, 0, 0, look.width + 6, 8, "rgb(0 0 0 / 0.25)");
  if (isYou) {
    context.strokeStyle = "#ffd166";
    context.lineWidth = 4;
    context.beginPath();
    context.ellipse(0, 0, look.width + 14, 13, 0, 0, Math.PI * 2);
    context.stroke();
  }

  context.save();
  context.scale(facing, 1);
  context.strokeStyle = look.beak;
  context.lineWidth = 4;
  context.beginPath();
  context.moveTo(-7, -12);
  context.lineTo(-7, 0);
  context.moveTo(7, -12);
  context.lineTo(7, 0);
  context.stroke();

  const headY = -56 - look.neck;
  context.strokeStyle = look.body;
  context.lineWidth = 14;
  context.beginPath();
  context.moveTo(4, -36);
  context.lineTo(5, headY);
  context.stroke();

  ellipse(context, 0, -30, look.width, 23, look.body);
  ellipse(context, look.width * 0.3, -27, look.width * 0.62, 17, look.belly);

  context.fillStyle = look.beak;
  context.beginPath();
  context.moveTo(14, headY - 6);
  context.lineTo(18 + look.beakLength, headY + 2);
  context.lineTo(14, headY + 8);
  context.fill();
  ellipse(context, 5, headY, 16, 15, look.body);
  ellipse(context, 11, headY - 3, 5.5, 5.5, "#ffffff");
  ellipse(context, 12.5, headY - 3, 2.8, 2.8, "#111111");
  context.restore();

  const name = BIRDS[player.bird] ?? "Bird";
  context.font = "700 20px ui-rounded, 'Nunito', 'Segoe UI', system-ui, sans-serif";
  context.textAlign = "center";
  context.lineJoin = "round";
  context.lineWidth = 5;
  context.strokeStyle = "#12313b";
  context.fillStyle = isYou ? "#ffd166" : isFellow ? "#c9a7ff" : "#ffffff";
  const label = isYou ? `${name} (you)` : isFellow ? `${name} (Wrecker)` : name;
  context.strokeText(label, 0, 34);
  context.fillText(label, 0, 34);
  context.restore();
}

function ellipse(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  radiusX: number,
  radiusY: number,
  colour: string,
): void {
  context.fillStyle = colour;
  context.beginPath();
  context.ellipse(x, y, radiusX, radiusY, 0, 0, Math.PI * 2);
  context.fill();
}
