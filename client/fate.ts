// The moment you become an Echo.
import type { Status } from "../shared/protocol.ts";
import { setText } from "./text.ts";

const screen = document.querySelector<HTMLElement>("#fate")!;
const heading = screen.querySelector("h2")!;
const next = document.querySelector<HTMLElement>("#fate-next")!;

const SHOW_MS = 4500;
let wasAlive = true;
/** Set until the screen is shown. After a vote, that is when the boat has left. */
let title: string | null = null;

export function showFate({ alive, role, phase }: Status): void {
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
  title = null;
  screen.hidden = false;
  setTimeout(() => (screen.hidden = true), SHOW_MS);
}
