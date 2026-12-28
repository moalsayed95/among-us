// One room: a match, the sockets of the people in it, and the clock that runs it.
import type { WebSocket } from "ws";
import { CLOSE, parseClientMessage } from "../shared/protocol.ts";
import { STEP_SECONDS } from "../shared/world.ts";
import {
  addPlayer,
  addStep,
  advance,
  createMatch,
  endMatch,
  type Player,
  startMatch,
} from "./match.ts";
import { viewFor } from "./view.ts";

// If a browser falls this far behind, skip its snapshots instead of queueing
// them. The next one it receives is complete anyway.
const MAX_WAITING_BYTES = 64 * 1024;

const TICK_MS = STEP_SECONDS * 1000;

export class Room {
  #match = createMatch();
  #sockets = new Map<Player, WebSocket>();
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
    this.#sockets.set(player, socket);

    socket.on("message", (data) => {
      const message = parseClientMessage(data.toString());
      if (!message) return;
      if (message.type === "input") addStep(player, { number: message.number, keys: message.keys });
      if (message.type === "start") startMatch(this.#match, player);
      if (message.type === "end") endMatch(this.#match, player);
    });

    socket.on("close", () => {
      this.#match.players.delete(player.id);
      this.#sockets.delete(player);
      if (this.#sockets.size === 0) {
        clearTimeout(this.#timer);
        this.#onEmpty();
      }
    });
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
    for (const [player, socket] of this.#sockets) {
      if (socket.bufferedAmount > MAX_WAITING_BYTES) continue;
      socket.send(JSON.stringify(viewFor(player, this.#match)));
    }
  }
}
