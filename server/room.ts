// One room: a match, the sockets of the people in it, and the clock that runs it.
import type { WebSocket } from "ws";
import { type ClientMessage, CLOSE, parseClientMessage } from "../shared/protocol.ts";
import { STEP_SECONDS } from "../shared/world.ts";
import {
  addPlayer,
  addStep,
  advance,
  createMatch,
  endMatch,
  type Player,
  removePlayer,
  startMatch,
} from "./match.ts";
import { startWork, stopWork } from "./jobs.ts";
import { readyToVote, report, ring, vote } from "./meeting.ts";
import { strike } from "./strike.ts";
import { mayHear, say } from "./talk.ts";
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
      if (message) this.#act(player, message);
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

  /** Messages are handled one at a time, in the order in which they arrive. */
  #act(player: Player, message: ClientMessage): void {
    const match = this.#match;
    switch (message.type) {
      case "input":
        addStep(player, { number: message.number, keys: message.keys });
        break;
      case "work":
        if (message.on) startWork(match, player);
        else stopWork(player);
        break;
      case "strike":
        strike(match, player);
        break;
      case "report":
        report(match, player);
        break;
      case "ring":
        ring(match, player);
        break;
      case "ready":
        readyToVote(match, player);
        break;
      case "vote":
        vote(match, player, message.for);
        break;
      case "say": {
        const said = say(match, player, message.text);
        if (!said) break;
        const text = JSON.stringify(said);
        for (const [listener, { socket }] of this.#lines) {
          if (mayHear(listener, player)) socket.send(text);
        }
        break;
      }
      case "start":
        startMatch(match, player);
        break;
      case "end":
        endMatch(match, player);
        break;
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
