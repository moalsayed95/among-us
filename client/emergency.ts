// The warning when something goes wrong on the island, and the two buttons that
// Wreckers have for making it go wrong.
import { EMERGENCIES, type Emergency, type EmergencyKind } from "../shared/emergency.ts";
import type { ClientMessage, Status } from "../shared/protocol.ts";
import { TICKS_PER_SECOND } from "../shared/ticks.ts";
import type { Spot } from "./art/signs.ts";
import { isTyping } from "./keyboard.ts";
import { setText } from "./text.ts";

const warning = document.querySelector<HTMLElement>("#emergency")!;
const title = warning.querySelector("h2")!;
const order = warning.querySelector("p")!;
const route = document.querySelector<HTMLElement>("#route")!;
const clock = document.querySelector<HTMLElement>("#route-clock")!;
const ship = document.querySelector<HTMLElement>("#ship")!;
const panel = document.querySelector<HTMLElement>("#sabotage")!;
const wait = panel.querySelector("p")!;
const buttons = [...panel.querySelectorAll("button")];

const TITLES = { oil: "Water in the oil", ship: "False lights on the rocks" } as const;

export function onSabotage(send: (message: ClientMessage) => void): void {
  const press = (i: number) => {
    const kind: EmergencyKind | undefined = EMERGENCIES[i];
    if (kind && !panel.hidden && !buttons[i]!.disabled) send({ type: "sabotage", kind });
  };
  buttons.forEach((button, i) => {
    button.addEventListener("click", () => {
      press(i);
      button.blur(); // or the space bar would press it again
    });
  });
  window.addEventListener("keydown", (event) => {
    if (!event.repeat && !isTyping(event)) press(["Digit1", "Digit2"].indexOf(event.code));
  });
}

export function showEmergency(status: Status, tick: number): void {
  const { emergency, sabotageReadyAt } = status;
  const roaming = status.phase === "roaming";
  warning.hidden = !roaming || !emergency;
  if (emergency) showWarning(status, emergency, tick);

  panel.hidden = !roaming || sabotageReadyAt === null || emergency !== null;
  if (sabotageReadyAt === null) return;
  const seconds = Math.ceil((sabotageReadyAt - tick) / TICKS_PER_SECOND);
  for (const button of buttons) button.disabled = seconds > 0;
  setText(wait, seconds > 0 ? `Make trouble in ${seconds}` : "Make trouble");
}

function showWarning(status: Status, { kind, from, until, spots }: Emergency, tick: number): void {
  setText(title, TITLES[kind]);
  setText(order, orderFor(status, kind, spots.filter(({ fixed }) => !fixed).map(({ place }) => place)));
  route.hidden = until === null;
  if (until === null) return;
  const left = Math.max(0, until - tick);
  ship.style.left = `${100 * (1 - left / (until - from))}%`;
  setText(clock, `Ship lands in ${Math.ceil(left / TICKS_PER_SECOND)}`);
  warning.classList.toggle("soon", left < 15 * TICKS_PER_SECOND);
}

function orderFor({ role, alive }: Status, kind: EmergencyKind, places: string[]): string {
  const where = places.join(" and ");
  if (!alive) return "Only the living can put this right.";
  if (role === "wrecker") return kind === "oil" ? "The Keepers can hardly see." : `Burning at: ${where}`;
  return kind === "oil" ? "Drain the tank in the oil store" : `Put them out: ${where}`;
}

/** Where to go. Echoes cannot help, so nothing points them there. */
export function trouble({ emergency, alive }: Status): Spot[] {
  if (!emergency || !alive) return [];
  return emergency.spots
    .filter(({ fixed }) => !fixed)
    .map(({ x, y, place }) => ({ x, y, label: place, alarm: true }));
}
