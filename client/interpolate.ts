// Everyone else. We cannot guess which way they will turn, so we do not try.
// We show them slightly in the past, where we know both ends of every move.
import type { PlayerView, Snapshot } from "../shared/protocol.ts";
import { STEP_SECONDS } from "../shared/world.ts";

const TICK_MS = STEP_SECONDS * 1000;

// Two ticks, or 100 ms. One covers the gap between snapshots. The other is spare
// time for a snapshot that arrives late.
const TICKS_BEHIND = 2;

// A hidden tab receives snapshots but draws nothing. Two seconds is plenty.
const MAX_SNAPSHOTS = 40;

export class OtherBirds {
  #snapshots: Snapshot[] = [];
  /** When tick 0 would have arrived, on this browser's clock. */
  #tickZero: number | null = null;

  /** Keep a snapshot that arrived at `now`, in milliseconds. */
  add(snapshot: Snapshot, now: number): void {
    this.#snapshots.push(snapshot);
    if (this.#snapshots.length > MAX_SNAPSHOTS) this.#snapshots.shift();

    // Snapshots arrive unevenly, but ticks are exactly 50 ms apart. A slow
    // average gives a steady clock, so late arrivals do not shake the picture.
    const guess = now - snapshot.tick * TICK_MS;
    if (this.#tickZero === null || Math.abs(guess - this.#tickZero) > 1000) this.#tickZero = guess;
    else this.#tickZero += (guess - this.#tickZero) * 0.05;
  }

  /** Where everybody was a moment ago. */
  at(now: number): PlayerView[] {
    if (this.#tickZero === null) return [];
    const tick = (now - this.#tickZero) / TICK_MS - TICKS_BEHIND;

    // Drop what is behind us. Keep one snapshot before `tick` and all after it.
    while (this.#snapshots.length > 1 && this.#snapshots[1]!.tick <= tick) this.#snapshots.shift();

    const [before, after] = this.#snapshots;
    // When nothing newer has arrived, birds wait at the last known place.
    if (!before || !after) return before?.players ?? [];

    const part = Math.max(0, (tick - before.tick) / (after.tick - before.tick));
    return before.players.map((player) => {
      const next = after.players.find((other) => other.id === player.id);
      if (!next) return player;
      return {
        ...player,
        x: player.x + (next.x - player.x) * part,
        y: player.y + (next.y - player.y) * part,
      };
    });
  }
}
