// Merrow Rock: every place on the island, and the footprint of every solid thing.
// To move a wall or add a barrel, change this file. The server and the browser
// both read it, so what you see is always what you bump into.

export type Point = { x: number; y: number };
/** Something round. We look at the island at an angle, so circles look flat. */
export type Round = { x: number; y: number; radiusX: number; radiusY: number };
/** Something with straight sides. (x, y) is the middle of its footprint. */
export type Box = { x: number; y: number; width: number; height: number };

export type Side = "north" | "south" | "east" | "west";
/** A gap in one wall. `offset` is how far it sits from the middle of that wall. */
export type Door = { side: Side; offset: number; width: number };
/** A room is a floor with walls around it. Walls stand outside the floor. */
export type Room = Box & { name: string; style: RoomStyle; doors: Door[] };
export type RoomStyle = "cottage" | "oil" | "weather" | "loft" | "boathouse";
/** A round wall. The radii are the floor inside it; doors are angles. */
export type Ring = Round & { thickness: number; doors: number[]; doorWidth: number };

export const WORLD = { width: 3200, height: 2200 };
export const ISLAND: Round = { x: 1600, y: 1120, radiusX: 1420, radiusY: 930 };

/** Bites the sea has taken out of the coast. */
export const COVES: Round[] = [
  { x: 1000, y: 2010, radiusX: 200, radiusY: 150 }, // where the boats go in
  { x: 200, y: 720, radiusX: 170, radiusY: 170 },
  { x: 1180, y: 190, radiusX: 190, radiusY: 110 },
  { x: 2130, y: 210, radiusX: 180, radiusY: 130 },
  { x: 3010, y: 900, radiusX: 150, radiusY: 130 },
  { x: 1660, y: 2085, radiusX: 220, radiusY: 100 },
  { x: 2790, y: 1740, radiusX: 220, radiusY: 160 },
];

/** A long ditch that the sea fills and empties. */
export type Channel = {
  name: string;
  points: Point[];
  halfWidth: number;
  /** True if low tide leaves sand to walk on, false if it is always too deep. */
  sandy: boolean;
  /** Boards that float level with the banks at high tide only. */
  pontoon?: Point & { halfWidth: number; direction: [number, number] };
};

// One crossing opens when the other closes, so the island is never the same twice
// in a row. There is always a longer way around: a test checks that.
export const CHANNELS: Channel[] = [
  {
    name: "Drowned Path",
    points: [
      { x: 2330, y: 1990 },
      { x: 2320, y: 1640 },
      { x: 2230, y: 1420 },
      { x: 2190, y: 1260 },
      { x: 2240, y: 1080 },
      { x: 2255, y: 950 },
    ],
    halfWidth: 52,
    sandy: true,
  },
  {
    name: "Seal Gut",
    points: [
      { x: 400, y: 1790 },
      { x: 600, y: 1560 },
      { x: 710, y: 1415 },
      { x: 900, y: 1312 },
      { x: 1190, y: 1180 },
    ],
    halfWidth: 42,
    sandy: false,
    pontoon: { x: 655, y: 1487, halfWidth: 46, direction: [0.797, 0.604] },
  },
];

export const WALL_THICKNESS = 28;

export const LIGHTHOUSE: Ring = {
  x: 1600,
  y: 900,
  radiusX: 290,
  radiusY: 210,
  thickness: 34,
  doors: [0, Math.PI / 2, Math.PI], // east, south, west
  doorWidth: 190,
};

export const COTTAGE: Room = {
  name: "Keepers' cottage",
  style: "cottage",
  x: 820,
  y: 640,
  width: 460,
  height: 300,
  doors: [
    { side: "east", offset: 40, width: 120 },
    { side: "south", offset: -60, width: 130 },
  ],
};
export const OIL_STORE: Room = {
  name: "Oil store",
  style: "oil",
  x: 2360,
  y: 620,
  width: 440,
  height: 280,
  doors: [
    { side: "west", offset: 40, width: 120 },
    { side: "south", offset: -60, width: 130 },
  ],
};
export const WEATHER_ROOM: Room = {
  name: "Weather room",
  style: "weather",
  x: 2600,
  y: 1130,
  width: 360,
  height: 280,
  doors: [
    { side: "west", offset: 40, width: 120 },
    { side: "south", offset: -80, width: 130 },
  ],
};
export const NET_LOFT: Room = {
  name: "Net loft",
  style: "loft",
  x: 560,
  y: 1160,
  width: 380,
  height: 280,
  doors: [
    { side: "east", offset: 30, width: 120 },
    { side: "south", offset: 60, width: 130 },
  ],
};
export const BOATHOUSE: Room = {
  name: "Boathouse",
  style: "boathouse",
  x: 1000,
  y: 1640,
  width: 440,
  height: 280,
  doors: [
    { side: "north", offset: 0, width: 130 },
    { side: "east", offset: 40, width: 120 },
    { side: "south", offset: 0, width: 220 },
  ],
};
export const ROOMS = [COTTAGE, OIL_STORE, WEATHER_ROOM, NET_LOFT, BOATHOUSE];

/** Rock pools that are too deep to paddle through. */
export const TIDE_POOLS: Round[] = [
  { x: 2180, y: 1560, radiusX: 120, radiusY: 66 },
  { x: 2430, y: 1650, radiusX: 92, radiusY: 52 },
  { x: 2220, y: 1750, radiusX: 80, radiusY: 44 },
  { x: 2560, y: 1500, radiusX: 66, radiusY: 38 },
];

export type RoundKind =
  | "lamp"
  | "stairs"
  | "bell"
  | "mast"
  | "table"
  | "tank"
  | "barrel"
  | "telescope"
  | "rope"
  | "rock"
  | "gorse"
  | "lantern post";
export type BoxKind =
  | "clockwork"
  | "shelf"
  | "stove"
  | "bunk"
  | "dresser"
  | "pump"
  | "charts"
  | "instruments"
  | "radio"
  | "net rack"
  | "workbench"
  | "crate"
  | "rowboat"
  | "oars"
  | "drystone";
export type RoundProp = Round & { kind: RoundKind };
export type BoxProp = Box & { kind: BoxKind };

const round = (kind: RoundKind, x: number, y: number, radiusX: number, radiusY: number) => ({
  kind,
  x,
  y,
  radiusX,
  radiusY,
});
const box = (kind: BoxKind, x: number, y: number, width: number, height: number) => ({
  kind,
  x,
  y,
  width,
  height,
});

export const BELL = round("bell", 1600, 1390, 46, 24);

export const ROUND_PROPS: RoundProp[] = [
  // Lamp room
  round("lamp", 1600, 890, 66, 42),
  round("stairs", 1450, 1000, 46, 30),
  // Out in the storm
  BELL,
  round("mast", 1600, 420, 26, 16),
  // Cottage
  round("table", 900, 670, 60, 34),
  // Oil store
  round("tank", 2480, 540, 72, 42),
  round("tank", 2320, 530, 54, 32),
  round("barrel", 2185, 515, 26, 16),
  round("barrel", 2550, 722, 26, 16),
  round("barrel", 2492, 728, 26, 16),
  // Weather room
  round("telescope", 2725, 1035, 34, 20),
  // Net loft
  round("rope", 570, 1190, 42, 25),
  // Boathouse
  round("barrel", 1190, 1755, 26, 16),
  round("rope", 825, 1735, 34, 20),

  round("rock", 1180, 1300, 58, 32),
  round("rock", 2060, 1340, 50, 28),
  round("rock", 1330, 460, 60, 32),
  round("rock", 1880, 440, 54, 30),
  round("rock", 1990, 1850, 62, 32),
  round("rock", 440, 880, 50, 28),
  round("rock", 2800, 1420, 54, 30),
  round("rock", 1480, 1840, 60, 32),
  round("rock", 2350, 1530, 44, 25),
  round("rock", 2060, 1690, 40, 23),
  round("gorse", 1190, 620, 54, 28),
  round("gorse", 2010, 640, 52, 28),
  round("gorse", 900, 1370, 56, 30),
  round("gorse", 1430, 1690, 50, 27),
  round("gorse", 2880, 1130, 40, 24),
  round("gorse", 440, 1400, 54, 28),
  round("gorse", 1120, 1060, 48, 26),
  round("lantern post", 1390, 1300, 10, 6),
  round("lantern post", 1810, 1300, 10, 6),
  round("lantern post", 1180, 800, 10, 6),
  round("lantern post", 2020, 800, 10, 6),
  round("lantern post", 890, 1130, 10, 6),
  round("lantern post", 2270, 1290, 10, 6),
  round("lantern post", 1330, 1690, 10, 6),
  round("lantern post", 2010, 1500, 10, 6),
];

export const BOX_PROPS: BoxProp[] = [
  // Lamp room
  box("clockwork", 1755, 795, 84, 34),
  box("shelf", 1450, 795, 84, 30),
  // Cottage
  box("stove", 820, 512, 84, 40),
  box("bunk", 650, 545, 104, 58),
  box("bunk", 650, 660, 104, 58),
  box("dresser", 975, 506, 110, 28),
  // Oil store
  box("pump", 2552, 625, 40, 50),
  // Weather room
  box("instruments", 2510, 1006, 130, 28),
  box("charts", 2620, 1145, 130, 60),
  box("radio", 2754, 1170, 46, 90),
  // Net loft
  box("net rack", 500, 1038, 170, 30),
  box("workbench", 396, 1170, 46, 120),
  box("crate", 704, 1048, 58, 40),
  // Boathouse
  box("rowboat", 1000, 1665, 84, 130),
  box("workbench", 1155, 1520, 96, 32),
  box("oars", 850, 1514, 110, 24),
  // Low stone walls that break up the open ground
  box("drystone", 1270, 1180, 170, 22),
  box("drystone", 1990, 1130, 22, 170),
  box("drystone", 2130, 980, 130, 22),
  box("drystone", 1100, 420, 22, 130),
];

/** Walls around a floor, cut into pieces where the doors are. */
export function wallsOf(room: Room): (Box & { side: Side })[] {
  const t = WALL_THICKNESS;
  const walls: (Box & { side: Side })[] = [];
  for (const side of ["north", "south", "east", "west"] as const) {
    const flat = side === "north" || side === "south";
    // North and south walls also cover the corners.
    const length = flat ? room.width + 2 * t : room.height;
    const away = (flat ? room.height : room.width) / 2 + t / 2;
    const place = side === "north" || side === "west" ? -away : away;

    const doors = room.doors
      .filter((door) => door.side === side)
      .sort((a, b) => a.offset - b.offset);
    let from = -length / 2;
    const piece = (to: number) => {
      const middle = (from + to) / 2;
      walls.push(
        flat
          ? { side, x: room.x + middle, y: room.y + place, width: to - from, height: t }
          : { side, x: room.x + place, y: room.y + middle, width: t, height: to - from },
      );
    };
    for (const door of doors) {
      piece(door.offset - door.width / 2);
      from = door.offset + door.width / 2;
    }
    piece(length / 2);
  }
  return walls;
}

/** Half of a door in the round wall, as an angle. */
export function halfDoor(ring: Ring, door: number): number {
  const across = Math.hypot(Math.sin(door) * ring.radiusX, Math.cos(door) * ring.radiusY);
  return ring.doorWidth / 2 / across;
}

/** A stone post on each side of each door, which also closes the wall's ends. */
export function doorPosts(ring: Ring): Round[] {
  return ring.doors.flatMap((door) =>
    [-1, 1].map((side) => {
      const angle = door + side * halfDoor(ring, door);
      return {
        x: ring.x + Math.cos(angle) * (ring.radiusX + ring.thickness / 2),
        y: ring.y + Math.sin(angle) * (ring.radiusY + ring.thickness / 2),
        radiusX: 24,
        radiusY: 18,
      };
    }),
  );
}

const OUTDOORS: (Round & { name: string })[] = [
  { name: "Lamp room", ...LIGHTHOUSE },
  { name: "Storm bell", x: 1600, y: 1420, radiusX: 300, radiusY: 190 },
  { name: "Tide pools", x: 2330, y: 1630, radiusX: 370, radiusY: 240 },
  { name: "Signal mast", x: 1600, y: 420, radiusX: 230, radiusY: 160 },
];

/** What players would call this spot when they argue about who was where. */
export function placeName({ x, y }: Point): string {
  const room = ROOMS.find(
    (room) => Math.abs(x - room.x) <= room.width / 2 && Math.abs(y - room.y) <= room.height / 2,
  );
  const outdoors = OUTDOORS.find(
    (place) => Math.hypot((x - place.x) / place.radiusX, (y - place.y) / place.radiusY) <= 1,
  );
  return room?.name ?? outdoors?.name ?? "Open ground";
}
