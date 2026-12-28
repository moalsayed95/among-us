// The moment you become an Echo.
import type { Status } from "../shared/protocol.ts";
import { drawBird } from "./art/bird.ts";
import { STANDING } from "./portrait.ts";
import { setText } from "./text.ts";

const screen = document.querySelector<HTMLElement>("#fate")!;
const heading = screen.querySelector("h2")!;
const next = document.querySelector<HTMLElement>("#fate-next")!;

const SHOW_MS = 4500;
/** Null until the first status. After a reload, an Echo is not told again. */
let wasAlive: boolean | null = null;
/** Set until the screen is shown. After a vote, that is when the boat has left. */
let title: string | null = null;

export function showFate({ alive, role, phase, crew, you }: Status): void {
  if (wasAlive && !alive) {
    title = phase === "roaming" ? "You were dragged under" : "You were rowed off the island";
  }
  wasAlive = alive;
  if (alive || phase === "over") {
    title = null;
    screen.hidden = true;
  }
  if (title === null || phase !== "roaming") return;

  setText(heading, title);
  setText(
    next,
    role === "keeper"
      ? "Finish your jobs. They still feed the lamp."
      : "Watch, and hope that the lamp goes out.",
  );
  drawYou(crew.find((member) => member.id === you)?.bird ?? 0);
  title = null;
  screen.hidden = false;
  setTimeout(() => (screen.hidden = true), SHOW_MS);
}

/** Your own bird, on its way down. */
function drawYou(bird: number): void {
  const picture = screen.querySelector("canvas")!;
  const brush = picture.getContext("2d")!;
  brush.setTransform(1, 0, 0, 1, 0, 0);
  brush.clearRect(0, 0, picture.width, picture.height);
  brush.translate(picture.width / 2 - 30, picture.height - 110);
  brush.scale(6, 6);
  drawBird(brush, bird, STANDING);
}
