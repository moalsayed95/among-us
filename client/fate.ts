// The moment you become an Echo.
import type { Status } from "../shared/protocol.ts";
import { setText } from "./text.ts";

const screen = document.querySelector<HTMLElement>("#fate")!;
const title = screen.querySelector("h2")!;
const next = document.querySelector<HTMLElement>("#fate-next")!;

const SHOW_MS = 4500;
let wasAlive = true;

export function showFate({ alive, role, phase }: Status): void {
  if (wasAlive && !alive) {
    setText(title, phase === "roaming" ? "You were dragged under" : "You were rowed off the island");
    setText(
      next,
      role === "keeper"
        ? "Finish your jobs. They still feed the lamp."
        : "Watch, and hope that the lamp goes out.",
    );
    screen.hidden = false;
    setTimeout(() => (screen.hidden = true), SHOW_MS);
  }
  if (alive) screen.hidden = true;
  wasAlive = alive;
}
