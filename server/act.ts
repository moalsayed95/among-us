// The only way in: every message a player sends ends up here, one at a time and
// in the order in which it arrived. (The only way out is view.ts.)
import type { ClientMessage, Said } from "../shared/protocol.ts";
import { startWork, stopWork } from "./jobs.ts";
import { addStep, endMatch, type Match, type Player, removePlayer, startMatch } from "./match.ts";
import { readyToVote, report, ring, vote } from "./meeting.ts";
import { sabotage } from "./sabotage.ts";
import { strike } from "./strike.ts";
import { say } from "./talk.ts";

/**
 * Each function checks the phase and the player by itself, and does nothing when
 * the move is not allowed. Returns what the bird said, if it said something.
 */
export function act(match: Match, player: Player, message: ClientMessage): Said | null {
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
    case "sabotage":
      sabotage(match, player, message.kind);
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
    case "say":
      return say(match, player, message.text);
    case "start":
      startMatch(match, player);
      break;
    case "end":
      endMatch(match, player);
      break;
    case "leave":
      removePlayer(match, player);
      break;
  }
  return null;
}
