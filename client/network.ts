// A slow network on purpose. On one laptop messages arrive almost at once, so
// the problems this chapter solves would be invisible.

export type Delay = {
  /** Extra round trip in milliseconds. Each direction waits half of it. */
  lag: number;
  /** Up to this many more milliseconds per message, chosen at random. */
  jitter: number;
};

/**
 * Wraps `deliver` so that every message arrives late. Messages never overtake
 * each other, because a WebSocket keeps them in order: a slow one holds up
 * everything behind it.
 */
export function delayed<T>(delay: Delay, deliver: (message: T) => void): (message: T) => void {
  const waiting: T[] = [];
  let lastArrival = 0;

  return (message) => {
    const now = performance.now();
    const arrival = now + delay.lag / 2 + Math.random() * delay.jitter;
    lastArrival = Math.max(lastArrival, arrival);
    waiting.push(message);
    setTimeout(() => deliver(waiting.shift()!), lastArrival - now);
  };
}
