// Your own bird. The browser walks it at once, in the same steps and with the
// same `move` as the server, and does not wait to be told what will happen.
import type { Keys, Step } from "../shared/protocol.ts";
import { move, type Point, STEP_SECONDS } from "../shared/world.ts";

export class OwnBird {
  #lastNumber = 0;
  /** Where the current step starts and ends. */
  #from: Point;
  #to: Point;
  /** How far we are into the current step, in seconds, or null when standing. */
  #intoStep: number | null = null;

  constructor(start: Point) {
    this.#from = start;
    this.#to = start;
  }

  /**
   * Let time pass. Returns the steps that began, to send to the server.
   *
   * A standing bird starts its first step at once. There is no clock to wait for.
   */
  advance(seconds: number, keys: Keys): Step[] {
    const begun: Step[] = [];
    // A hidden tab stops drawing. Do not walk all that time when it returns.
    let left = Math.min(seconds, 0.25);

    while (true) {
      if (this.#intoStep !== null) {
        const rest = STEP_SECONDS - this.#intoStep;
        if (left < rest) {
          this.#intoStep += left;
          return begun;
        }
        left -= rest;
        this.#intoStep = null;
      }

      if (!keys.up && !keys.down && !keys.left && !keys.right) return begun;
      this.#intoStep = 0;
      this.#from = this.#to;
      this.#to = move(this.#from, keys, STEP_SECONDS);
      begun.push({ number: ++this.#lastNumber, keys });
    }
  }

  /** Where to draw the bird now: part of the way through its step. */
  position(): Point {
    if (this.#intoStep === null) return this.#to;
    const part = this.#intoStep / STEP_SECONDS;
    return {
      x: this.#from.x + (this.#to.x - this.#from.x) * part,
      y: this.#from.y + (this.#to.y - this.#from.y) * part,
    };
  }
}
