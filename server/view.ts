import type { PlayerView, Snapshot } from "../shared/protocol.ts";
import { hostOf, type Match, type Player } from "./match.ts";

/**
 * The gate: the only way game state leaves the server.
 *
 * Each field is copied by name, so a secret in Player stays on the server until
 * somebody writes a line here that lets it out.
 */
export function viewFor(viewer: Player, match: Match): Snapshot {
  const players: PlayerView[] = [];
  for (const player of match.players.values()) {
    players.push({
      id: player.id,
      bird: player.bird,
      // A tenth of a unit is finer than a pixel, and much shorter as JSON.
      x: Math.round(player.x * 10) / 10,
      y: Math.round(player.y * 10) / 10,
    });
  }

  // Wreckers know each other. Nobody else's role is ever sent to anyone.
  const fellowWreckers: string[] = [];
  if (viewer.role === "wrecker") {
    for (const player of match.players.values()) {
      if (player !== viewer && player.role === "wrecker") fellowWreckers.push(player.id);
    }
  }

  return {
    type: "snapshot",
    tick: match.tick,
    you: viewer.id,
    lastStep: viewer.lastStep,
    phase: match.phase,
    phaseEndsAt: match.phaseEndsAt,
    host: hostOf(match)?.id ?? viewer.id,
    role: viewer.role,
    fellowWreckers,
    players,
  };
}
