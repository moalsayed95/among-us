// The lab: a panel for slowing the network down, to see and film the problem.
// Add ?lab to the link to open it. Without it, players get the normal game.
import type { Delay } from "./network.ts";

const panel = document.querySelector<HTMLElement>("#lab")!;
const isOpen = new URL(location.href).searchParams.has("lab");
panel.hidden = !isOpen;

export const delay: Delay = { lag: 0, jitter: 0 };
/** What the lab can switch off, to compare before and after. */
export const use = { prediction: true, interpolation: true, ghost: false };

if (isOpen) {
  slider("lag", (value) => (delay.lag = value));
  slider("jitter", (value) => (delay.jitter = value));
  checkbox("predict", (on) => (use.prediction = on));
  checkbox("interpolate", (on) => (use.interpolation = on));
  checkbox("ghost", (on) => (use.ghost = on));
}

export function onCheat(action: () => void): void {
  panel.querySelector("#cheat")!.addEventListener("click", action);
}

export function showNumbers(unconfirmed: number, corrections: number): void {
  if (!isOpen) return;
  const text = `Steps on their way: ${unconfirmed}. Corrections: ${corrections}`;
  const numbers = panel.querySelector("#numbers")!;
  if (numbers.textContent !== text) numbers.textContent = text;
}

function slider(id: string, onChange: (value: number) => void): void {
  const input = panel.querySelector<HTMLInputElement>(`#${id}`)!;
  const output = panel.querySelector<HTMLOutputElement>(`output[for=${id}]`)!;
  const update = () => {
    output.textContent = `${input.value} ms`;
    onChange(input.valueAsNumber);
  };
  input.addEventListener("input", update);
  update();
}

function checkbox(id: string, onChange: (on: boolean) => void): void {
  const input = panel.querySelector<HTMLInputElement>(`#${id}`)!;
  input.addEventListener("change", () => onChange(input.checked));
  onChange(input.checked);
}
