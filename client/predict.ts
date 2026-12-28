// Your own bird. The browser walks it in the same steps as the server.
import type { Keys, Step } from "../shared/protocol.ts";
import { STEP_SECONDS } from "../shared/world.ts";

export class OwnBird {
  #lastNumber = 0;
  /** How far we are into the current step, in seconds, or null when standing. */
  #intoStep: number | null = null;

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
      begun.push({ number: ++this.#lastNumber, keys });
    }
  }
}
