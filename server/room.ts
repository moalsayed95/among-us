// One room: a match, the sockets of the people in it, and the clock that runs it.
import type { WebSocket } from "ws";
import { CLOSE, parseClientMessage } from "../shared/protocol.ts";
import { TICKS_PER_SECOND } from "../shared/world.ts";
import { addPlayer, advance, createMatch, type Player } from "./match.ts";
import { viewFor } from "./view.ts";

// If a browser falls this far behind, skip its snapshots instead of queueing
// them. The next one it receives is complete anyway.
const MAX_WAITING_BYTES = 64 * 1024;

export class Room {
  #match = createMatch();
  #sockets = new Map<Player, WebSocket>();
  #timer: NodeJS.Timeout;
  #onEmpty: () => void;

  constructor(onEmpty: () => void) {
    this.#onEmpty = onEmpty;
    this.#timer = setInterval(() => this.#tick(), 1000 / TICKS_PER_SECOND);
  }

  join(socket: WebSocket): void {
    const player = addPlayer(this.#match);
    if (!player) {
      socket.close(CLOSE.roomFull, "This room is full");
      return;
    }
    this.#sockets.set(player, socket);

    socket.on("message", (data) => {
      const message = parseClientMessage(data.toString());
      if (message) player.keys = message.keys;
    });

    socket.on("close", () => {
      this.#match.players.delete(player.id);
      this.#sockets.delete(player);
      if (this.#sockets.size === 0) {
        clearInterval(this.#timer);
        this.#onEmpty();
      }
    });
  }

  #tick(): void {
    advance(this.#match);
    for (const [player, socket] of this.#sockets) {
      if (socket.bufferedAmount > MAX_WAITING_BYTES) continue;
      socket.send(JSON.stringify(viewFor(player, this.#match)));
    }
  }
}
