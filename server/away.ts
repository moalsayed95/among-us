// A player whose connection is gone. The bird keeps its place for a while, and
// stands where it was. It can still be dragged under, or pulling out the cable
// would be the best way to survive.
import { LOBBY_SEAT_TICKS, SEAT_TICKS } from "../shared/seat.ts";
import { stopWork } from "./jobs.ts";
import { type Match, type Player, removePlayer, standStill } from "./match.ts";

export function goAway(match: Match, player: Player): void {
  player.awaySince = match.tick;
  letGo(player);
}

export function comeBack(player: Player): void {
  player.awaySince = null;
  letGo(player);
}

/** The old browser no longer holds any keys, and its last steps are history. */
function letGo(player: Player): void {
  stopWork(player);
  standStill(player);
}

/** Called on every tick. Whoever stays away too long is out of the match. */
export function clearSeats(match: Match): void {
  const isWaiting = match.phase === "lobby" || match.phase === "over";
  const patience = isWaiting ? LOBBY_SEAT_TICKS : SEAT_TICKS;
  for (const player of match.players.values()) {
    if (player.awaySince !== null && match.tick - player.awaySince >= patience) removePlayer(match, player);
  }
}
