// Your list of jobs, the lamp in the corner, and the marks on the island.
import { isDone, JOBS, nextStep } from "../shared/jobs.ts";
import type { Status } from "../shared/protocol.ts";
import type { Spot } from "./art/signs.ts";
import { setText } from "./text.ts";

const panel = document.querySelector<HTMLElement>("#jobs")!;
const title = panel.querySelector("h2")!;
const list = panel.querySelector("ul")!;
const lamp = document.querySelector<HTMLElement>("#lamp")!;
const lampName = document.querySelector<HTMLElement>("#lamp-name")!;
const lampOil = document.querySelector<HTMLElement>("#lamp-oil")!;

let shown = "";

export function showJobs(status: Status): void {
  const { jobs, role } = status;
  panel.hidden = lamp.hidden = jobs.length === 0;
  if (panel.hidden) return;

  const percent = Math.round((status.lamp.done / Math.max(1, status.lamp.total)) * 100);
  setText(lampName, `Lamp ${percent}% fed`);
  lampOil.style.width = `${percent}%`;
  lamp.style.setProperty("--fed", String(percent / 100));

  const now = role + JSON.stringify(jobs);
  if (now === shown) return;
  shown = now;
  setText(title, role === "wrecker" ? "Pretend to do these" : "Your jobs");
  list.replaceChildren(
    ...jobs.map((job) => {
      const item = document.createElement("li");
      const { name, steps } = JOBS[job.id]!;
      item.textContent = name;
      item.className = isDone(job) ? "done" : "";
      const next = nextStep(job);
      const hint = document.createElement("small");
      const count = steps.length > 1 ? ` (${job.step + 1} of ${steps.length})` : "";
      // Most jobs are one step with the same name, so then the place is enough.
      const what = next && next.what !== name ? `: ${next.what}${count}` : "";
      hint.textContent = next ? next.place + what : "";
      item.append(hint);
      return item;
    }),
  );
}

export function spotsOf({ jobs }: Status): Spot[] {
  return jobs.flatMap((job) => {
    const step = nextStep(job);
    return step ? [{ x: step.x, y: step.y, label: step.place }] : [];
  });
}
