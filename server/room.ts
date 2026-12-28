// One room: a match, the sockets of the people in it, and the clock that runs it.
import type { WebSocket } from "ws";
import { CLOSE, parseClientMessage, type Said } from "../shared/protocol.ts";
import { STEP_SECONDS } from "../shared/world.ts";
import { act } from "./act.ts";
import { addPlayer, advance, createMatch, type Player, removePlayer } from "./match.ts";
import { mayHear } from "./talk.ts";
import { Post } from "./view.ts";

// If a browser falls this far behind, skip its messages instead of queueing
// them. The next ones it receives are complete anyway.
const MAX_WAITING_BYTES = 64 * 1024;

const TICK_MS = STEP_SECONDS * 1000;

type Line = { socket: WebSocket; post: Post };

export class Room {
  #match = createMatch();
  #lines = new Map<Player, Line>();
  #timer: NodeJS.Timeout | undefined;
  #nextTick = performance.now();
  #onEmpty: () => void;

  constructor(onEmpty: () => void) {
    this.#onEmpty = onEmpty;
    this.#waitForNextTick();
  }

  join(socket: WebSocket): void {
    if (this.#match.phase !== "lobby") {
      socket.close(CLOSE.matchRunning, "This match has already started");
      return;
    }
    const player = addPlayer(this.#match);
    if (!player) {
      socket.close(CLOSE.roomFull, "This room is full");
      return;
    }
    this.#lines.set(player, { socket, post: new Post() });

    socket.on("message", (data) => {
      const message = parseClientMessage(data.toString());
      const said = message && act(this.#match, player, message);
      if (said) this.#pass(said, player);
    });

    socket.on("close", () => {
      removePlayer(this.#match, player);
      this.#lines.delete(player);
      if (this.#lines.size === 0) {
        clearTimeout(this.#timer);
        this.#onEmpty();
      }
    });
  }

  /** Speech goes out at once, to everyone who may hear it. */
  #pass(said: Said, from: Player): void {
    const text = JSON.stringify(said);
    for (const [listener, { socket }] of this.#lines) {
      if (mayHear(listener, from)) socket.send(text);
    }
  }

  // Each setInterval call is a little late, and the lateness adds up. Browsers
  // now walk by their own clocks, so ours has to be right: always aim for the
  // time the next tick should have been.
  #waitForNextTick(): void {
    this.#nextTick += TICK_MS;
    const now = performance.now();
    // After a long pause, such as a sleeping laptop, start again from here.
    if (now - this.#nextTick > 1000) this.#nextTick = now;
    this.#timer = setTimeout(() => this.#tick(), this.#nextTick - now);
  }

  #tick(): void {
    this.#waitForNextTick();
    advance(this.#match);
    for (const [player, { socket, post }] of this.#lines) {
      if (socket.bufferedAmount > MAX_WAITING_BYTES) continue;
      for (const message of post.next(player, this.#match)) socket.send(message);
    }
  }
}
