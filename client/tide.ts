// The tide dial in the corner: what the water does now, and when it turns.
import { ticksUntilTurn, tideAt } from "../shared/tide.ts";
import { TICKS_PER_SECOND } from "../shared/ticks.ts";

const dial = document.querySelector<HTMLElement>("#tide")!;
const name = document.querySelector<HTMLElement>("#tide-name")!;
const news = document.querySelector<HTMLElement>("#tide-news")!;

const NEWS = {
  low: "Drowned Path is open",
  high: "Seal Gut pontoon is open",
} as const;

export function showTide(tick: number): void {
  const tide = tideAt(tick);
  const seconds = Math.ceil(ticksUntilTurn(tick) / TICKS_PER_SECOND);
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  dial.dataset.tide = tide;
  dial.classList.toggle("soon", seconds <= 10);
  setText(name, `${tide === "low" ? "Low" : "High"} tide, turns in ${clock}`);
  setText(news, NEWS[tide]);
}

function setText(element: HTMLElement, value: string): void {
  if (element.textContent !== value) element.textContent = value;
}
