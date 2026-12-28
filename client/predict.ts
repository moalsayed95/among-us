// Your own bird. The browser walks it at once, in the same steps and with the
// same `move` as the server. When the server disagrees, the server wins.
import type { Keys, Step } from "../shared/protocol.ts";
import type { Tide } from "../shared/tide.ts";
import { move, type Point, STEP_SECONDS } from "../shared/world.ts";

// A small correction is blended in over about this long, so that it is hard to
// see. A big one is a real jump, and hiding it would look like sliding.
const BLEND_SECONDS = 0.1;
const BIG_JUMP = 200;

export class OwnBird {
  /** Steps we sent that no snapshot has included yet. */
  #unconfirmed: Step[] = [];
  #lastNumber: number;
  /** How far the picture still is from where the bird really is. */
  #blend: Point = { x: 0, y: 0 };
  /** How often the server has disagreed with us. Shown in the lab. */
  corrections = 0;
  /** Where the current step starts and ends. */
  #from: Point;
  #to: Point;
  /** How far we are into the current step, in seconds, or null when standing. */
  #intoStep: number | null = null;

  /**
   * After a reload the server has already done many steps of this bird. Count on
   * from there: it would ignore a second step number 1.
   */
  constructor(start: Point, lastStep: number) {
    this.#lastNumber = lastStep;
    this.#from = start;
    this.#to = start;
  }

  /**
   * Let time pass. Returns the steps that began, to send to the server.
   *
   * A standing bird starts its first step at once. There is no clock to wait for.
   */
  advance(seconds: number, keys: Keys, tide: Tide): Step[] {
    const begun: Step[] = [];
    // A hidden tab stops drawing. Do not walk all that time when it returns.
    let left = Math.min(seconds, 0.25);

    const fade = Math.exp(-seconds / BLEND_SECONDS);
    this.#blend = { x: this.#blend.x * fade, y: this.#blend.y * fade };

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
      this.#to = move(this.#from, keys, STEP_SECONDS, tide);
      const step = { number: ++this.#lastNumber, keys };
      this.#unconfirmed.push(step);
      begun.push(step);
    }
  }

  /**
   * The server says where the bird was after step `lastStep`. That is old news:
   * we have taken more steps since. Start from its answer and redo those.
   */
  correct(server: Point, lastStep: number, tide: Tide): void {
    this.#unconfirmed = this.#unconfirmed.filter((step) => step.number > lastStep);
    let position: Point = { x: server.x, y: server.y };
    for (const step of this.#unconfirmed) {
      position = move(position, step.keys, STEP_SECONDS, tide);
    }

    const shift = { x: position.x - this.#to.x, y: position.y - this.#to.y };
    this.#from = { x: this.#from.x + shift.x, y: this.#from.y + shift.y };
    this.#to = position;

    // Keep the picture where it is for now, and let the difference fade.
    const size = Math.hypot(shift.x, shift.y);
    if (size > BIG_JUMP) this.#blend = { x: 0, y: 0 };
    else this.#blend = { x: this.#blend.x - shift.x, y: this.#blend.y - shift.y };

    // Positions are rounded for the trip, so tiny differences are normal.
    if (size > 1) this.corrections += 1;
  }

  /** For the lab: what a cheat does when it edits the position in its browser. */
  cheat(distance: number): void {
    this.#to = { x: this.#to.x + distance, y: this.#to.y };
    this.#from = this.#to;
  }

  get unconfirmed(): number {
    return this.#unconfirmed.length;
  }

  /** Where to draw the bird now: part of the way through its step. */
  position(): Point {
    const part = this.#intoStep === null ? 1 : this.#intoStep / STEP_SECONDS;
    return {
      x: this.#from.x + (this.#to.x - this.#from.x) * part + this.#blend.x,
      y: this.#from.y + (this.#to.y - this.#from.y) * part + this.#blend.y,
    };
  }
}
