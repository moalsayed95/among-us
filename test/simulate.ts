// Two browsers and a server, played on a pretend clock. It runs the real game
// code, so a minute of play at any delay takes a moment and never varies.
import { OtherBirds } from "../client/interpolate.ts";
import { OwnBird } from "../client/predict.ts";
import { addPlayer, addStep, advance, createMatch, type Player } from "../server/match.ts";
import { snapshotFor } from "../server/view.ts";
import type { Keys, PlayerView, Snapshot, Step } from "../shared/protocol.ts";
import { tideAt } from "../shared/tide.ts";
import { STEP_SECONDS } from "../shared/world.ts";

export type Options = {
  /** Round trip and jitter in milliseconds, for both players. */
  lag: number;
  jitter: number;
  /** Which keys the walking player holds at a given time. */
  keysAt: (ms: number) => Keys;
  start: { x: number; y: number };
  ms: number;
  /** Where the server moves the walker by itself, if it does. */
  shoveAt?: { ms: number; x: number };
};

/** What was on screen in one frame. */
export type Frame = {
  ms: number;
  /** The walker on their own screen: with prediction, and as the server last said. */
  own: PlayerView;
  ownRaw: PlayerView;
  /** The walker on the other player's screen: interpolated, and as it arrived. */
  other: PlayerView;
  otherRaw: PlayerView;
  corrections: number;
};

const FRAME_MS = 1000 / 60;

export function simulate(options: Options): Frame[] {
  let seed = 7;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

  /** One direction of one connection: late, but always in order. */
  function wire<T>(deliver: (message: T, ms: number) => void) {
    const waiting: { message: T; arrival: number }[] = [];
    let last = 0;
    return {
      send(message: T, ms: number) {
        last = Math.max(last, ms + options.lag / 2 + random() * options.jitter);
        waiting.push({ message, arrival: last });
      },
      deliverUntil(ms: number) {
        while (waiting[0] && waiting[0].arrival <= ms) {
          const { message, arrival } = waiting.shift()!;
          deliver(message, arrival);
        }
      },
    };
  }

  const match = createMatch();
  const walker = addPlayer(match)!;
  const watcher = addPlayer(match)!;
  Object.assign(walker, options.start);

  let ownBird: OwnBird | null = null;
  const otherBirds = new OtherBirds();
  let walkerLatest: Snapshot | null = null;
  let watcherLatest: Snapshot | null = null;

  const steps = wire<Step>((step) => addStep(walker, step));
  const toWalker = wire<Snapshot>((snapshot) => {
    walkerLatest = snapshot;
    const mine = find(snapshot, walker);
    ownBird ??= new OwnBird(mine, snapshot.lastStep);
    ownBird.correct(mine, snapshot.lastStep, tideAt(snapshot.tick));
  });
  const toWatcher = wire<Snapshot>((snapshot, ms) => {
    watcherLatest = snapshot;
    otherBirds.add(snapshot, ms);
  });

  const frames: Frame[] = [];
  let nextTick = 0;
  let shoved = false;
  for (let ms = 0; ms < options.ms; ms += FRAME_MS) {
    while (nextTick <= ms) {
      steps.deliverUntil(nextTick);
      if (options.shoveAt && !shoved && nextTick >= options.shoveAt.ms) {
        walker.x += options.shoveAt.x;
        shoved = true;
      }
      advance(match);
      toWalker.send(snapshotFor(walker, match), nextTick);
      toWatcher.send(snapshotFor(watcher, match), nextTick);
      nextTick += STEP_SECONDS * 1000;
    }
    toWalker.deliverUntil(ms);
    toWatcher.deliverUntil(ms);
    if (!ownBird || !walkerLatest || !watcherLatest) continue;

    const bird = ownBird as OwnBird;
    for (const step of bird.advance(FRAME_MS / 1000, options.keysAt(ms), tideAt(match.tick))) steps.send(step, ms);
    const ownRaw = find(walkerLatest, walker);
    frames.push({
      ms,
      own: { ...ownRaw, ...bird.position() },
      ownRaw,
      other: otherBirds.at(ms).find((player) => player.id === walker.id)!,
      otherRaw: find(watcherLatest, walker),
      corrections: bird.corrections,
    });
  }
  return frames;
}

function find(snapshot: Snapshot, player: Player): PlayerView {
  return snapshot.players.find((other) => other.id === player.id)!;
}
