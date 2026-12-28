// The connection to the server. When it breaks, this opens a new one, says who
// we are, and keeps trying until it works.
import { type ClientMessage, type Hello, type ServerMessage } from "../shared/protocol.ts";

/**
 * A cable that is pulled out sends no goodbye, and the browser may not notice for
 * minutes. But the server speaks 20 times a second, so silence is a sign.
 */
const SILENCE_MS = 4000;

const FIRST_WAIT_MS = 500;
const LONGEST_WAIT_MS = 5000;

/**
 * How long to wait before the next try: twice as long after each failure. The
 * random part spreads the players out. When a server comes back, they would
 * otherwise all knock in the same moment, and knock it over again.
 */
export function waitBefore(attempt: number, random: () => number = Math.random): number {
  const longest = Math.min(LONGEST_WAIT_MS, FIRST_WAIT_MS * 2 ** attempt);
  return longest * (0.5 + random() / 2);
}

export type Events = {
  /** The secret to come back with, or null for a new player. */
  seat: () => string | null;
  onMessage: (message: ServerMessage) => void;
  /** The connection broke. We are already trying again. */
  onLost: () => void;
  /** The server closed the door and said why. Trying again would not help. */
  onRefused: (reason: string, code: number) => void;
};

export class Connection {
  readonly #url: string;
  readonly #events: Events;
  #socket: WebSocket | null = null;
  #failures = 0;
  #lastHeard = 0;
  #retry: ReturnType<typeof setTimeout> | undefined;
  readonly #watch: ReturnType<typeof setInterval>;

  constructor(url: string, events: Events) {
    this.#url = url;
    this.#events = events;
    this.#watch = setInterval(() => {
      if (this.#socket && performance.now() - this.#lastHeard > SILENCE_MS) this.#lose();
    }, 500);
    this.connect();
  }

  get isOpen(): boolean {
    return this.#socket?.readyState === WebSocket.OPEN;
  }

  send(message: ClientMessage | Hello): void {
    if (this.isOpen) this.#socket!.send(JSON.stringify(message));
  }

  /** Try now. */
  connect(): void {
    clearTimeout(this.#retry);
    this.#drop();
    const socket = new WebSocket(this.#url);
    this.#socket = socket;
    this.#lastHeard = performance.now();
    // An old socket can still have something to say. Only listen to the newest.
    const listen = <K extends keyof WebSocketEventMap>(type: K, on: (event: WebSocketEventMap[K]) => void) =>
      socket.addEventListener(type, (event) => {
        if (socket === this.#socket) on(event);
      });

    listen("open", () => this.send({ type: "hello", seat: this.#events.seat() }));
    listen("message", (event) => {
      this.#lastHeard = performance.now();
      this.#failures = 0;
      this.#events.onMessage(JSON.parse(event.data as string) as ServerMessage);
    });
    listen("close", ({ code, reason }) => {
      // Codes from 4000 are the server's own words. Everything else is an accident.
      if (code < 4000) return this.#lose();
      this.stop();
      this.#events.onRefused(reason, code);
    });
  }

  /** Break the connection on purpose, to see what happens. For the lab. */
  cut(ms: number): void {
    this.#lose(ms);
  }

  stop(): void {
    clearInterval(this.#watch);
    clearTimeout(this.#retry);
    this.#drop();
  }

  #lose(wait = waitBefore(this.#failures)): void {
    this.#failures += 1;
    this.#drop();
    this.#events.onLost();
    this.#retry = setTimeout(() => this.connect(), wait);
  }

  #drop(): void {
    const socket = this.#socket;
    this.#socket = null; // first, so that its "close" is no news to us
    socket?.close();
  }
}
