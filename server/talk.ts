// What birds say in a meeting, and who may hear it.
import type { Said, Talk } from "../shared/protocol.ts";
import { TICKS_PER_SECOND } from "../shared/ticks.ts";
import type { Match, Player } from "./match.ts";
import { mayNotice } from "./view.ts";

/** Returns the message to pass on, or null if this bird may not speak now. */
export function say(match: Match, from: Player, text: string): Said | null {
  if (match.phase !== "meeting" && match.phase !== "voting") return null;
  // One message a second is faster than anyone types, and too slow to flood.
  if (match.tick < from.quietUntil) return null;
  from.quietUntil = match.tick + TICKS_PER_SECOND;
  const said: Said = { type: "said", from: from.id, text, ...(!from.alive && { echo: true }) };
  const heardBy = [...match.players.values()].filter((listener) => mayHear(listener, from));
  match.meeting!.talk.push({ said, heardBy: new Set(heardBy.map(({ id }) => id)) });
  return said;
}

/**
 * What this player has heard in this meeting, for a browser that lost it. We wrote
 * down who heard each line when it was said. Asking `mayHear` now would be wrong:
 * a bird that was just voted off is an Echo, and would get what Echoes said before.
 */
export function talkFor(listener: Player, match: Match): Talk | null {
  if (!match.meeting) return null;
  const heard = match.meeting.talk.filter(({ heardBy }) => heardBy.has(listener.id));
  return { type: "talk", lines: heard.map(({ said }) => said) };
}

/** Nobody alive hears an Echo. In a meeting everyone is close enough to hear the rest. */
export const mayHear = mayNotice;
