// One room: a match, the sockets of the people in it, and the clock that runs it.
import { randomBytes } from "node:crypto";
import type { WebSocket } from "ws";
import { CLOSE, parseClientMessage, type Said, type Seat } from "../shared/protocol.ts";
import { STEP_SECONDS } from "../shared/world.ts";
import { act } from "./act.ts";
import { comeBack, goAway } from "./away.ts";
import { addPlayer, advance, createMatch, type Player } from "./match.ts";
import { mayHear, talkFor } from "./talk.ts";
import { Post } from "./view.ts";

// If a browser falls this far behind, skip its messages instead of queueing
// them. The next ones it receives are complete anyway.
const MAX_WAITING_BYTES = 64 * 1024;

const TICK_MS = STEP_SECONDS * 1000;

type Line = { socket: WebSocket; post: Post };

export class Room {
  #match = createMatch();
  /** Who sits where, by the secret of the seat. Only that player's browser knows it. */
  #seats = new Map<string, Player>();
  /** The connections that are open now. A player who is away has a seat but no line. */
  #lines = new Map<Player, Line>();
  #timer: NodeJS.Timeout | undefined;
  #nextTick = performance.now();
  #onEmpty: () => void;

  constructor(onEmpty: () => void) {
    this.#onEmpty = onEmpty;
    this.#waitForNextTick();
  }

  /** With the secret of a seat you get your bird back. Without one you are new. */
  join(socket: WebSocket, seat: string | null): void {
    const player = seat === null ? undefined : this.#seats.get(seat);
    if (player && this.#match.players.has(player.id)) this.#return(socket, seat!, player);
    else this.#welcome(socket);
  }

  #welcome(socket: WebSocket): void {
    if (this.#match.phase !== "lobby") {
      socket.close(CLOSE.matchRunning, "This match has already started");
      return;
    }
    const player = addPlayer(this.#match);
    if (!player) {
      socket.close(CLOSE.roomFull, "This room is full");
      return;
    }
    // 128 random bits. Trying a billion a second would take longer than the
    // universe has existed.
    const secret = randomBytes(16).toString("base64url");
    this.#seats.set(secret, player);
    this.#connect(socket, secret, player);
  }

  /**
   * The new connection always wins. After a lost one, the old socket can look
   * healthy for half a minute, and its owner should not have to wait for that.
   */
  #return(socket: WebSocket, secret: string, player: Player): void {
    const old = this.#lines.get(player);
    this.#lines.delete(player);
    old?.socket.close(CLOSE.movedAway, "Your bird is in another window now");
    comeBack(player);
    const post = this.#connect(socket, secret, player);
    // Speech is sent once, so a browser that comes back has to be told again. The
    // names in it only make sense after the status.
    for (const message of post.next(player, this.#match)) socket.send(message);
    const talk = talkFor(player, this.#match);
    if (talk) socket.send(JSON.stringify(talk));
  }

  #connect(socket: WebSocket, secret: string, player: Player): Post {
    // A new Post has sent nothing yet, so its first status is a complete one.
    const post = new Post();
    this.#lines.set(player, { socket, post });
    socket.send(JSON.stringify({ type: "seat", secret } satisfies Seat));
    // The same bird may have a newer socket by now, or be gone from the match.
    const isCurrent = () => this.#lines.get(player)?.socket === socket && this.#match.players.has(player.id);

    socket.on("message", (data) => {
      if (!isCurrent()) return;
      const message = parseClientMessage(data.toString());
      const said = message && act(this.#match, player, message);
      if (said) this.#pass(said, player);
    });

    socket.on("close", () => {
      if (!isCurrent()) return;
      this.#lines.delete(player);
      goAway(this.#match, player);
    });
    return post;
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
    this.#timer = setTimeout(() => this.#tick(), Math.max(0, this.#nextTick - now));
  }

  #tick(): void {
    this.#waitForNextTick();
    advance(this.#match);
    this.#forgetWhoLeft();
    for (const [player, { socket, post }] of this.#lines) {
      if (socket.bufferedAmount > MAX_WAITING_BYTES) continue;
      for (const message of post.next(player, this.#match)) socket.send(message);
    }
  }

  /** Whoever is no longer in the match has no seat. An empty room closes. */
  #forgetWhoLeft(): void {
    for (const [secret, player] of this.#seats) {
      if (this.#match.players.has(player.id)) continue;
      this.#seats.delete(secret);
      this.#lines.get(player)?.socket.close();
      this.#lines.delete(player);
    }
    if (this.#seats.size > 0) return;
    this.stop();
    this.#onEmpty();
  }

  /** Stop the clock. */
  stop(): void {
    clearTimeout(this.#timer);
  }
}
