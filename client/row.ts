// A row of birds on the jetty, with their names on the board below. The names
// are part of the page. The birds are painted above wherever their names are.
import { BIRDS, type CrewMember } from "../shared/protocol.ts";
import { drawJetty } from "./art/jetty.ts";
import { setText } from "./text.ts";

type Label = { note: string; className: string };

const calm = matchMedia("(prefers-reduced-motion: reduce)");

export class JettyRow {
  readonly #canvas: HTMLCanvasElement;
  readonly #list: HTMLElement;
  #birds: { id: string; bird: number; landed: number }[] = [];
  #light = 0;
  #lastTime = 0;

  constructor(canvas: HTMLCanvasElement, list: HTMLElement) {
    this.#canvas = canvas;
    this.#list = list;
  }

  /** `places` is how many there are in all. The rest are shown as free. */
  show(crew: CrewMember[], places: number, labelOf: (member: CrewMember) => Label): void {
    const now = performance.now() / 1000;
    this.#birds = crew.map(({ id, bird }) => {
      return this.#birds.find((known) => known.id === id) ?? { id, bird, landed: now };
    });

    const slots = this.#list.children;
    while (slots.length > places) slots[0]!.remove();
    while (slots.length < places) {
      const slot = document.createElement("li");
      slot.append(document.createElement("b"), document.createElement("small"));
      this.#list.append(slot);
    }
    this.#list.style.setProperty("--places", String(places));
    Array.from(slots).forEach((slot, i) => {
      const member = crew[i];
      const { note, className } = member ? labelOf(member) : { note: "", className: "free" };
      if (slot.className !== className) slot.className = className;
      setText(slot.children[0]!, member ? BIRDS[member.bird]! : "Free");
      setText(slot.children[1]!, note);
    });
  }

  /** `goal` is how strong the lamp should burn. It gets there slowly. */
  draw(goal: number, dark = false): void {
    const { width, height } = this.#canvas.getBoundingClientRect();
    const boxes = Array.from(this.#list.children, (slot) => slot.getBoundingClientRect());
    const first = boxes[0];
    if (width === 0 || height === 0 || !first) return;

    const now = performance.now() / 1000;
    const seconds = Math.min(0.1, now - this.#lastTime);
    this.#lastTime = now;
    this.#light += (goal - this.#light) * (calm.matches ? 1 : 1 - Math.exp(-4 * seconds));

    // On a narrow screen the birds stand in two rows, one behind the other.
    const rows = new Set(boxes.map((box) => Math.round(box.top))).size;
    const size = Math.min(1.8, first.width / 76, height / 500 / rows ** 0.4);
    const front = first.top;
    drawJetty(this.#canvas, {
      width,
      height,
      deck: front - (rows > 1 ? 130 : 40) * size,
      front,
      size,
      places: boxes.map((box, i) => {
        const bird = this.#birds[i];
        const isBehind = rows > 1 && box.top - first.top < 1;
        return {
          bird: bird ? bird.bird : null,
          x: box.left + box.width / 2,
          y: front - (isBehind ? 106 : 20) * size,
          since: bird && !calm.matches ? now - bird.landed : 10,
        };
      }),
      light: this.#light,
      dark,
      time: calm.matches ? 1 : now,
    });
  }
}
