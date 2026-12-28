// The bar on top: the connection is lost, or the server closed the door.
import { CLOSE } from "../shared/protocol.ts";
import { setText } from "./text.ts";

const bar = document.querySelector<HTMLElement>("#notice")!;
const text = bar.querySelector("span")!;
const clock = bar.querySelector("b")!;
const button = bar.querySelector("button")!;

let press = () => {};
button.addEventListener("click", () => press());

let countdown: ReturnType<typeof setInterval> | undefined;

/**
 * Called for every failed try. The clock runs from the first one. `seconds` is how
 * long the server keeps our bird, or null if we never had one.
 */
export function showLost(seconds: number | null, tryNow: () => void): void {
  press = tryNow;
  if (countdown) return;
  setText(text, seconds ? "The connection is lost. We are trying to get you back." : "The server does not answer. We keep trying.");
  setText(button, "Try now");
  bar.hidden = false;

  const end = performance.now() + (seconds ?? 0) * 1000;
  const update = () => {
    const left = Math.ceil((end - performance.now()) / 1000);
    if (seconds) setText(clock, left > 0 ? `Your bird waits for ${left} s` : "Your bird may have left");
  };
  update();
  countdown = setInterval(update, 250);
}

export function hideNotice(): void {
  clearInterval(countdown);
  countdown = undefined;
  bar.hidden = true;
}

export function showRefused(reason: string, code: number): void {
  hideNotice();
  setText(text, `${reason || "The server said goodbye"}.`);
  setText(clock, "");
  setText(button, code === CLOSE.movedAway ? "Play here" : "Try again");
  press = () => location.reload();
  bar.hidden = false;
}
