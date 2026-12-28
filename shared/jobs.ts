// The jobs that keep the lamp burning, and where on the island they are done.
import type { Point } from "./map.ts";
import { wallBetween } from "./world.ts";

export type JobStep = Point & { place: string; what: string; seconds: number };
export type JobInfo = { name: string; steps: JobStep[] };

/** How close a bird must stand to work. */
export const JOB_REACH = 70;
export const JOBS_EACH = 5;

const at = (place: string, x: number, y: number, what: string, seconds: number): JobStep => ({
  place,
  x,
  y,
  what,
  seconds,
});

// (x, y) is where the bird stands, not where the thing is. Jobs with two steps
// send a bird across the island, which is when it is alone.
export const JOBS: JobInfo[] = [
  { name: "Trim the wick", steps: [at("Lamp room", 1600, 955, "Trim the wick", 5)] },
  { name: "Wind the clockwork", steps: [at("Lamp room", 1745, 835, "Wind the clockwork", 6)] },
  {
    name: "Bring oil to the lamp",
    steps: [
      at("Oil store", 2505, 645, "Fill the can", 3),
      at("Lamp room", 1525, 925, "Pour the oil", 3),
    ],
  },
  {
    name: "Polish the great lens",
    steps: [
      at("Lamp room", 1465, 835, "Fetch the polish", 2),
      at("Lamp room", 1675, 925, "Polish the lens", 5),
    ],
  },
  { name: "Mend the herring net", steps: [at("Net loft", 500, 1080, "Mend the net", 7)] },
  {
    name: "Splice a mooring rope",
    steps: [
      at("Net loft", 570, 1240, "Splice the rope", 4),
      at("Boathouse", 1068, 1690, "Tie up the boat", 3),
    ],
  },
  {
    name: "Log the storm",
    steps: [
      at("Weather room", 2510, 1045, "Read the dials", 3),
      at("Weather room", 2620, 1200, "Mark the chart", 3),
    ],
  },
  { name: "Warn the ships", steps: [at("Weather room", 2735, 1240, "Send the warning", 6)] },
  { name: "Look out for sails", steps: [at("Weather room", 2680, 1065, "Look out to sea", 5)] },
  { name: "Caulk the rowboat", steps: [at("Boathouse", 930, 1665, "Fill the cracks", 7)] },
  { name: "Grease the oars", steps: [at("Boathouse", 850, 1555, "Grease the oars", 4)] },
  {
    name: "Hoist a dry flag",
    steps: [
      at("Cottage", 975, 545, "Fetch a dry flag", 2),
      at("Signal mast", 1600, 460, "Hoist the flag", 4),
    ],
  },
  { name: "Bank up the stove", steps: [at("Cottage", 820, 555, "Shovel the coal", 5)] },
  { name: "Free a stranded crab", steps: [at("Tide pools", 2420, 1570, "Free the crab", 5)] },
];

/** One job on a player's list. `step` counts the steps that are done. */
export type Job = { id: number; step: number };

export const isDone = (job: Job): boolean => job.step >= JOBS[job.id]!.steps.length;
export const nextStep = (job: Job): JobStep | undefined => JOBS[job.id]!.steps[job.step];

/**
 * The job a bird can work on from here: the nearest one within reach, but not
 * through a wall. The server decides with this, the browser shows a hint with it.
 */
export function jobWithinReach(from: Point, jobs: Job[]): Job | undefined {
  let best: Job | undefined;
  let shortest = JOB_REACH;
  for (const job of jobs) {
    const step = nextStep(job);
    if (!step) continue;
    const distance = Math.hypot(step.x - from.x, step.y - from.y);
    if (distance > shortest || wallBetween(from, step)) continue;
    best = job;
    shortest = distance;
  }
  return best;
}
