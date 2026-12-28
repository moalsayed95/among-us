// How long a bird waits for a player whose connection is gone.
import { TICKS_PER_SECOND } from "./ticks.ts";

/** In a match, long enough for a reload, a tunnel or a router that restarts. */
export const SEAT_SECONDS = 60;
/** Before and after a match, others are waiting to begin. */
export const LOBBY_SEAT_SECONDS = 10;

export const SEAT_TICKS = SEAT_SECONDS * TICKS_PER_SECOND;
export const LOBBY_SEAT_TICKS = LOBBY_SEAT_SECONDS * TICKS_PER_SECOND;
