// What birds say in a meeting, and who may hear it.
import type { Said } from "../shared/protocol.ts";
import { TICKS_PER_SECOND } from "../shared/ticks.ts";
import type { Match, Player } from "./match.ts";
import { mayNotice } from "./view.ts";

/** Returns the message to pass on, or null if this bird may not speak now. */
export function say(match: Match, from: Player, text: string): Said | null {
  if (match.phase !== "meeting" && match.phase !== "voting") return null;
  // One message a second is faster than anyone types, and too slow to flood.
  if (match.tick < from.quietUntil) return null;
  from.quietUntil = match.tick + TICKS_PER_SECOND;
  return { type: "said", from: from.id, text, ...(!from.alive && { echo: true }) };
}

/** Nobody alive hears an Echo. In a meeting everyone is close enough to hear the rest. */
export const mayHear = mayNotice;
