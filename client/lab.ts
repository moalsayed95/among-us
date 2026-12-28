// The lab: a panel for slowing the network down, to see and film the problem.
// Add ?lab to the link to open it. Without it, players get the normal game.
import type { Delay } from "./network.ts";

const panel = document.querySelector<HTMLElement>("#lab")!;
const isOpen = new URL(location.href).searchParams.has("lab");
panel.hidden = !isOpen;

export const delay: Delay = { lag: 0, jitter: 0 };

if (isOpen) {
  slider("lag", (value) => (delay.lag = value));
  slider("jitter", (value) => (delay.jitter = value));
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
