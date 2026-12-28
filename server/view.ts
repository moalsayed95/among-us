import type { MeetingView, PlayerView, Snapshot, Status } from "../shared/protocol.ts";
import { hostOf, type Match, type Player } from "./match.ts";
import type { Meeting } from "./meeting.ts";

// The gate: the only way game state leaves the server.
//
// Each field is copied by name, so a secret in Player stays on the server until
// somebody writes a line here that lets it out.

/** The living cannot see Echoes. Echoes see everyone. */
export function maySee(viewer: Player, other: Player): boolean {
  return viewer === other || other.alive || !viewer.alive;
}

/** What changes all the time: who is where. Sent on every tick. */
export function snapshotFor(viewer: Player, match: Match): Snapshot {
  const players: PlayerView[] = [];
  for (const player of match.players.values()) {
    if (!maySee(viewer, player)) continue;
    players.push({
      id: player.id,
      bird: player.bird,
      // A tenth of a unit is finer than a pixel, and much shorter as JSON.
      x: Math.round(player.x * 10) / 10,
      y: Math.round(player.y * 10) / 10,
      ...(player.work && { working: true }),
      ...(!player.alive && { echo: true }),
    });
  }
  return { type: "snapshot", tick: match.tick, lastStep: viewer.lastStep, players };
}

/** Everything else. Sent only when it is not the same as last time. */
export function statusFor(viewer: Player, match: Match): Status {
  // Wreckers know each other. Nobody else's role is ever sent to anyone.
  const fellowWreckers: string[] = [];
  if (viewer.role === "wrecker") {
    for (const player of match.players.values()) {
      if (player !== viewer && player.role === "wrecker") fellowWreckers.push(player.id);
    }
  }

  return {
    type: "status",
    you: viewer.id,
    phase: match.phase,
    phaseEndsAt: match.phaseEndsAt,
    host: hostOf(match)?.id ?? viewer.id,
    crew: [...match.players.values()].map(({ id, bird }) => ({
      id,
      bird,
      missing: match.missing.has(id),
    })),
    role: viewer.role,
    fellowWreckers,
    alive: viewer.alive,
    strikeReadyAt: viewer.role === "wrecker" && viewer.alive ? viewer.strikeReadyAt : null,
    lanterns: match.lanterns.map(({ id, bird, x, y }) => ({
      id,
      bird,
      x: Math.round(x),
      y: Math.round(y),
    })),
    bellReadyAt: viewer.hasRung ? null : match.bellReadyAt,
    meeting: meetingFor(match.meeting),
    outcome: match.outcome && {
      ...match.outcome,
      wreckers: [...match.players.values()].filter((p) => p.role === "wrecker").map((p) => p.id),
    },
    jobs: viewer.jobs.map(({ id, step }) => ({ id, step })),
    work: viewer.work && {
      id: viewer.work.job.id,
      from: viewer.work.from,
      until: viewer.work.until,
    },
    lamp: match.lamp,
  };
}

function meetingFor(meeting: Meeting | null): MeetingView | null {
  if (!meeting) return null;
  const { caller, lantern, ready, votes, verdict } = meeting;
  return { caller, lantern, ready: [...ready], voted: [...votes.keys()], verdict };
}

/** Everything one connection receives, in order. Each connection has its own. */
export class Post {
  #lastStatus = "";

  /** The messages for this tick: the status if it changed, then the snapshot. */
  next(viewer: Player, match: Match): string[] {
    const messages = [JSON.stringify(snapshotFor(viewer, match))];
    const status = JSON.stringify(statusFor(viewer, match));
    if (status !== this.#lastStatus) {
      this.#lastStatus = status;
      messages.unshift(status);
    }
    return messages;
  }
}
