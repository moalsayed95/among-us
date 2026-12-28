// How a practice bird thinks. It gets the same messages as a browser and nothing
// more, so it cannot cheat. It even looks away from what a screen would not show.
import { type Emergency, fixWithinReach } from "../shared/emergency.ts";
import { JOBS, jobWithinReach, type Job, nextStep } from "../shared/jobs.ts";
import { placeName, type Point } from "../shared/map.ts";
import { lanternWithinReach } from "../shared/meeting.ts";
import {
  BIRDS,
  type ClientMessage,
  type Keys,
  type Lantern,
  type PlayerView,
  type Said,
  type ServerMessage,
  type Snapshot,
  type Status,
} from "../shared/protocol.ts";
import { nearestWithinReach } from "../shared/strike.ts";
import { TICKS_PER_SECOND } from "../shared/ticks.ts";
import { tideAt } from "../shared/tide.ts";
import { nextPoint } from "./paths.ts";

/** Half of what a player's screen shows, a little less to be fair. */
const SIGHT = { x: 600, y: 330 };
const STILL: Keys = { up: false, down: false, left: false, right: false };

const canSee = (from: Point, to: Point) =>
  Math.abs(from.x - to.x) < SIGHT.x && Math.abs(from.y - to.y) < SIGHT.y;
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export class Brain {
  #status: Status | null = null;
  #snapshot: Snapshot | null = null;
  #random: () => number;
  #number = 0;

  // On the island
  #job: Job | null = null;
  #stroll: Point | null = null;
  #waitUntil = 0;
  #goal: Point | null = null;
  #to: Point = { x: 0, y: 0 };
  #lookAt = 0;
  #checkAt = 0;
  #checked: Point = { x: 0, y: 0 };
  #workAsked = 0;
  /** Lanterns this bird has seen. Out of its light they are no longer sent, so it has to remember. */
  #knownLanterns = new Map<string, Lantern>();
  #sabotageAt = 0;
  /** The emergency this bird has made up its mind about, by the tick it began, and what it will do. */
  #trouble = { from: 0, helps: false, goAt: 0 };
  #place = "Storm bell";

  // In a meeting
  #suspicion = new Map<string, number>();
  #heard = new Set<string>();
  #speakAt = 0;
  #answerAt = 0;
  #doneAt = 0;
  #voteAt = 0;

  constructor(random: () => number = Math.random) {
    this.#random = random;
  }

  get status(): Status | null {
    return this.#status;
  }

  hear(message: ServerMessage): void {
    if (message.type === "status") this.#news(message);
    else if (message.type === "snapshot") this.#snapshot = message;
    else if (message.type === "said") this.#listen(message);
  }

  /** Called once per tick. Returns what this bird does now. */
  act(): ClientMessage[] {
    const status = this.#status;
    const me = this.#snapshot?.players.find((player) => player.id === status?.you);
    if (!status || !me) return [];
    switch (status.phase) {
      case "lobby":
        return this.#wander(me);
      case "roaming":
        return this.#roam(me, status);
      case "meeting":
      case "voting":
        return status.alive ? this.#meet(status) : [];
      default:
        return [];
    }
  }

  #between(from: number, to: number): number {
    return from + this.#random() * (to - from);
  }
  #soon(from: number, to: number): number {
    return (this.#snapshot?.tick ?? 0) + this.#between(from, to) * TICKS_PER_SECOND;
  }
  #oneOf<T>(things: T[]): T | undefined {
    return things[Math.floor(this.#random() * things.length)];
  }

  #news(status: Status): void {
    const before = this.#status;
    this.#status = status;
    if (status.phase === "dealing") {
      this.#suspicion.clear();
      this.#job = null;
    }
    if (status.phase === "meeting" && before?.phase !== "meeting") {
      this.#speakAt = this.#soon(3, 14);
      this.#answerAt = 0;
      this.#doneAt = this.#soon(15, 24);
      this.#heard.clear();
      this.#knownLanterns.clear();
      this.#job = null;
    }
    if (status.phase === "voting" && before?.phase !== "voting") this.#voteAt = this.#soon(2, 9);
    if (status.phase === "roaming" && before?.phase === "verdict") {
      // Old suspicions fade.
      for (const [id, much] of this.#suspicion) this.#suspicion.set(id, much / 2);
    }
  }

  // ---- On the island ----

  #roam(me: PlayerView, status: Status): ClientMessage[] {
    const { tick, players } = this.#snapshot!;
    this.#place = placeName(me);
    const others = players.filter((other) => other.id !== me.id && !other.echo && canSee(me, other));
    if (!status.alive) return this.#work(me, status);

    for (const lantern of status.lanterns) {
      if (this.#knownLanterns.has(lantern.id) || !canSee(me, lantern)) continue;
      this.#knownLanterns.set(lantern.id, lantern);
      // Whoever stands next to a fresh lantern had better explain that.
      for (const other of others) {
        const away = distance(other, lantern);
        if (away < 260) this.#suspect(other.id, away < 110 ? 4 : 1.5);
      }
    }

    if (status.role === "wrecker") {
      const hunt = this.#hunt(me, status, others, tick);
      if (hunt) return hunt;
      const idea = this.#scheme(status, tick);
      if (idea) return idea;
    } else {
      const [lantern] = this.#knownLanterns.values();
      if (lanternWithinReach(me, status.lanterns)) return [{ type: "report" }];
      if (lantern) return [...this.#letGo(status), ...this.#walkTo(me, lantern)];
    }
    return (status.emergency && this.#help(me, status, status.emergency)) ?? this.#work(me, status);
  }

  /** Wait a little longer than necessary, then make some kind of trouble. */
  #scheme({ sabotageReadyAt, emergency }: Status, tick: number): ClientMessage[] | null {
    if (sabotageReadyAt === null || emergency || tick < sabotageReadyAt) {
      this.#sabotageAt = 0;
      return null;
    }
    if (this.#sabotageAt === 0) this.#sabotageAt = this.#soon(2, 30);
    if (tick < this.#sabotageAt) return null;
    this.#sabotageAt = 0;
    return [{ type: "sabotage", kind: this.#random() < 0.5 ? "oil" : "ship" }];
  }

  /** Not everybody runs: some trust the others, and most Wreckers only watch. */
  #help(me: PlayerView, status: Status, emergency: Emergency): ClientMessage[] | null {
    const { tick } = this.#snapshot!;
    if (this.#trouble.from !== emergency.from) {
      const willing = status.role === "wrecker" ? 0.15 : emergency.kind === "ship" ? 0.85 : 0.5;
      this.#trouble = { from: emergency.from, helps: this.#random() < willing, goAt: this.#soon(0.5, 3) };
    }
    if (!this.#trouble.helps || tick < this.#trouble.goAt) return null;
    if (status.work?.id === null) return [];
    if (status.work) return this.#letGo(status);
    const [goal] = emergency.spots.filter(({ fixed }) => !fixed).sort((a, b) => distance(a, me) - distance(b, me));
    if (!goal) return null;
    this.#job = null;
    if (fixWithinReach(me, emergency) === -1 || distance(me, goal) > 40) return this.#walkTo(me, goal);
    if (tick - this.#workAsked < 15) return [];
    this.#workAsked = tick;
    return [{ type: "work", on: true }];
  }

  #hunt(me: PlayerView, status: Status, others: PlayerView[], tick: number): ClientMessage[] | null {
    if (status.strikeReadyAt === null || tick < status.strikeReadyAt) return null;
    const keepers = others.filter((other) => !status.fellowWreckers.includes(other.id));
    const alone = keepers.filter(
      (keeper) => !keepers.some((other) => other !== keeper && distance(other, keeper) < 430),
    );
    const near = nearestWithinReach(me, keepers);
    if (near && alone.includes(near)) {
      // Off to somewhere else, and quickly.
      const far = JOBS.flatMap((job) => job.steps).filter((step) => distance(step, me) > 900);
      this.#job = null;
      this.#stroll = this.#oneOf(far) ?? null;
      this.#waitUntil = 0;
      return [{ type: "strike" }];
    }
    const [victim] = alone.sort((a, b) => distance(a, me) - distance(b, me));
    if (!victim || distance(victim, me) > 480) return null;
    return [...this.#letGo(status), ...this.#walkTo(me, victim)];
  }

  #letGo(status: Status): ClientMessage[] {
    return status.work ? [{ type: "work", on: false }] : [];
  }

  #work(me: PlayerView, status: Status): ClientMessage[] {
    const tick = this.#snapshot!.tick;
    if (status.work || tick < this.#waitUntil) return [];

    if (this.#stroll) {
      if (distance(me, this.#stroll) > 60) return this.#walkTo(me, this.#stroll);
      this.#stroll = null;
      this.#waitUntil = this.#soon(1, 5);
      return [];
    }

    const open = status.jobs.filter((job) => nextStep(job));
    const current = open.find((job) => job.id === this.#job?.id);
    // A step is finished: straighten your back before the next thing.
    if (this.#job && current?.step !== this.#job.step) {
      this.#job = null;
      this.#waitUntil = this.#soon(0.5, 5);
      return [];
    }
    if (!this.#job) {
      if (open.length === 0 || this.#random() < 0.22) {
        this.#stroll = this.#oneOf(JOBS.flatMap((job) => job.steps))!;
        return [];
      }
      this.#job = this.#oneOf(open)!;
    }

    const goal = nextStep(this.#job)!;
    if (distance(me, goal) > 34) return this.#walkTo(me, goal);
    if (jobWithinReach(me, status.jobs)?.id !== this.#job.id) {
      const other = jobWithinReach(me, status.jobs);
      if (other) this.#job = other;
    }
    if (tick - this.#workAsked < 15) return [];
    this.#workAsked = tick;
    return [{ type: "work", on: true }];
  }

  #wander(me: PlayerView): ClientMessage[] {
    const tick = this.#snapshot!.tick;
    if (tick < this.#waitUntil) return [];
    if (!this.#stroll || distance(me, this.#stroll) < 50) {
      this.#waitUntil = this.#soon(0, 3);
      this.#stroll = {
        x: 1600 + this.#between(-280, 280),
        y: 1500 + this.#between(-60, 110),
      };
      return [];
    }
    return this.#walkTo(me, this.#stroll);
  }

  #walkTo(me: Point, goal: Point): ClientMessage[] {
    // Looking for the way is the slow part of a bird, so do it 4 times a second.
    const { tick } = this.#snapshot!;
    if (tick >= this.#lookAt || goal !== this.#goal || distance(me, this.#to) < 12) {
      this.#goal = goal;
      this.#to = nextPoint(me, goal, tideAt(tick));
      this.#lookAt = tick + 5;
    }
    // Wedged behind a barrel? Take a few steps in any direction and try again.
    if (tick >= this.#checkAt) {
      if (tick - this.#checkAt < 5 && distance(me, this.#checked) < 20) {
        const angle = this.#between(0, Math.PI * 2);
        this.#to = { x: me.x + Math.cos(angle) * 300, y: me.y + Math.sin(angle) * 300 };
        this.#lookAt = this.#soon(0.3, 1.2);
      }
      this.#checkAt = tick + 20;
      this.#checked = me;
    }
    const to = this.#to;
    const dx = to.x - me.x;
    const dy = to.y - me.y;
    const near = 8; // less than one step
    const keys = { ...STILL, left: dx < -near, right: dx > near, up: dy < -near, down: dy > near };
    if (!keys.left && !keys.right && !keys.up && !keys.down) return [];
    // A bird that came back counts on from the last step the server knows.
    this.#number = Math.max(this.#number, this.#snapshot!.lastStep) + 1;
    return [{ type: "input", number: this.#number, keys }];
  }

  // ---- In a meeting ----

  #suspect(id: string, much: number): void {
    this.#suspicion.set(id, (this.#suspicion.get(id) ?? 0) + much);
  }

  /** A bird that is named makes everybody look at it. You can use that. */
  #listen({ from, text }: Said): void {
    const status = this.#status;
    if (!status || from === status.you || this.#heard.has(from)) return;
    if (/\b(not|n't|safe|innocent|trust)\b|n't/i.test(text)) return;
    for (const { id, bird, missing } of status.crew) {
      if (missing || id === from || !new RegExp(`\\b${BIRDS[bird]}\\b`, "i").test(text)) continue;
      this.#heard.add(from);
      if (id === status.you) this.#answerAt = this.#soon(1.5, 4);
      else if (!status.fellowWreckers.includes(id)) this.#suspect(id, 1);
    }
  }

  #meet(status: Status): ClientMessage[] {
    const tick = this.#snapshot!.tick;
    const nameOf = (id: string) => BIRDS[status.crew.find((member) => member.id === id)!.bird];
    const present = status.crew.filter(({ id, missing }) => !missing && id !== status.you);
    const others = present.filter(({ id }) => !status.fellowWreckers.includes(id));
    const [worst] = others
      .map(({ id }) => ({ id, much: this.#suspicion.get(id) ?? 0 }))
      .sort((a, b) => b.much - a.much);

    if (status.phase === "voting") {
      if (tick < this.#voteAt || status.meeting!.voted.includes(status.you)) return [];
      this.#voteAt = Infinity;
      const sure = worst !== undefined && worst.much >= (this.#random() < 0.35 ? 1 : 2);
      return [{ type: "vote", for: sure ? worst.id : null }];
    }

    if (this.#speakAt && tick >= this.#speakAt) {
      this.#speakAt = 0;
      return [{ type: "say", text: this.#statement(status, worst, others.map(({ id }) => id), nameOf) }];
    }
    if (this.#answerAt && tick >= this.#answerAt) {
      this.#answerAt = 0;
      const answers = ["That was not me!", "Me? I was busy with my jobs.", "You are looking at the wrong bird."];
      return [{ type: "say", text: this.#oneOf(answers)! }];
    }
    if (tick >= this.#doneAt && !status.meeting!.ready.includes(status.you)) {
      this.#doneAt = this.#soon(1, 2); // ask again only if the first one got lost
      return [{ type: "ready" }];
    }
    return [];
  }

  #statement(
    status: Status,
    worst: { id: string; much: number } | undefined,
    others: string[],
    nameOf: (id: string) => string | undefined,
  ): string {
    if (worst && worst.much >= 1.5) {
      return this.#oneOf([
        `I saw the ${nameOf(worst.id)} right next to that lantern.`,
        `It was the ${nameOf(worst.id)}. I am quite sure.`,
        `Ask the ${nameOf(worst.id)} what happened there.`,
      ])!;
    }
    if (status.role === "wrecker" && this.#random() < 0.55) {
      const scapegoat = this.#oneOf(others);
      if (scapegoat) return `The ${nameOf(scapegoat)} has done no work all night.`;
    }
    const place = this.#place === "Open ground" ? "out in the rain" : `at the ${this.#place.toLowerCase()}`;
    return this.#oneOf([`I was ${place}.`, `I was ${place} and saw nothing.`, "Did anyone see where it happened?"])!;
  }
}
