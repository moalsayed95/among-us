// A match that is already under way, with Wreckers we choose. For tests only.
import { strikeRest } from "../shared/strike.ts";
import { addPlayer, advance, createMatch, DEALING_TICKS, type Match, startMatch } from "../server/match.ts";

export function play({ wreckers, count = 4, seed = 7 }: { wreckers: number[]; count?: number; seed?: number }) {
  const match = createMatch();
  const players = Array.from({ length: count }, () => addPlayer(match)!);
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  startMatch(match, players[0]!, (limit) => Math.floor(random() * limit));
  players.forEach((player, i) => (player.role = wreckers.includes(i) ? "wrecker" : "keeper"));
  wait(match, DEALING_TICKS);
  return { match, players };
}

export function wait(match: Match, ticks: number): void {
  for (let i = 0; i < ticks; i++) advance(match);
}

/** Until the Wreckers can strike. */
export const rest = (match: Match): void => wait(match, strikeRest(match.dealtTo));
