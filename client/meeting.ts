// The meeting: a panel with the roll call, the talk and the vote. The birds
// themselves stand around the bell on the island, so nobody leaves the scene.
import {
  BIRDS,
  type ClientMessage,
  type CrewMember,
  type Said,
  type Status,
} from "../shared/protocol.ts";
import { TICKS_PER_SECOND } from "../shared/ticks.ts";
import { coatOf, drawBird } from "./art/bird.ts";
import { setText } from "./text.ts";

const panel = document.querySelector<HTMLElement>("#meeting")!;
const title = panel.querySelector("h2")!;
const clock = document.querySelector<HTMLElement>("#meeting-clock")!;
const roll = document.querySelector<HTMLElement>("#roll")!;
const talk = document.querySelector<HTMLElement>("#talk")!;
const form = panel.querySelector("form")!;
const input = form.querySelector("input")!;
const ready = document.querySelector<HTMLButtonElement>("#ready")!;
const nobody = document.querySelector<HTMLButtonElement>("#nobody")!;
const banner = document.querySelector<HTMLElement>("#verdict")!;

const BUBBLE_MS = 6000;
const bubbles = new Map<string, { text: string; until: number }>();

let send: (message: ClientMessage) => void = () => {};
let latest: Status | null = null;
/** The bird you pressed once. A second press casts the vote. */
let chosen: string | null = null;
let yourVote: string | null = null;
let shown = "";

const nameOf = (id: string): string => {
  const bird = latest?.crew.find((member) => member.id === id)?.bird;
  return bird === undefined ? "bird that left" : BIRDS[bird]!;
};

export function onMeeting(sender: (message: ClientMessage) => void): void {
  send = sender;
  ready.addEventListener("click", () => send({ type: "ready" }));
  nobody.addEventListener("click", () => cast("nobody"));
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (text) send({ type: "say", text });
    input.value = "";
  });
}

export function showMeeting(status: Status, tick: number): void {
  const { meeting, phase } = status;
  latest = status;
  panel.hidden = meeting === null;
  banner.hidden = phase !== "verdict";
  if (!meeting) {
    if (shown) {
      talk.replaceChildren();
      bubbles.clear();
      chosen = yourVote = null;
      shown = "";
      input.blur();
    }
    return;
  }

  const seconds = Math.max(0, Math.ceil(((status.phaseEndsAt ?? tick) - tick) / TICKS_PER_SECOND));
  const parts = { meeting: "Talk", voting: "Vote", verdict: "The verdict" } as const;
  if (phase in parts) setText(clock, `${parts[phase as keyof typeof parts]}, ${seconds} s`);

  const now = JSON.stringify([phase, meeting, status.crew, status.alive, chosen, yourVote]);
  if (now === shown) return;
  shown = now;
  setText(
    title,
    meeting.lantern
      ? `The ${nameOf(meeting.caller)} found the ${nameOf(meeting.lantern)}'s lantern`
      : `The ${nameOf(meeting.caller)} rang the storm bell`,
  );
  showRoll(status);

  const { you, alive } = status;
  ready.hidden = phase !== "meeting" || !alive;
  ready.disabled = meeting.ready.includes(you);
  setText(ready, ready.disabled ? "Waiting for the others" : "I am ready to vote");
  nobody.hidden = phase !== "voting" || !alive || meeting.voted.includes(you);
  nobody.classList.toggle("chosen", chosen === "nobody");
  setText(nobody, chosen === "nobody" ? "Press again: nobody leaves" : "Nobody should leave");
  form.hidden = phase === "verdict";
  input.placeholder = alive ? "Say something" : "Only Echoes hear you";
  if (phase === "verdict") showVerdict(status);
}

function showRoll(status: Status): void {
  const { meeting, phase, you, alive } = status;
  const canVote = phase === "voting" && alive && !meeting!.voted.includes(you);
  // Rebuilding a row would take the focus away from whoever uses the keyboard.
  const focused = document.activeElement?.getAttribute("data-id");
  roll.replaceChildren(...status.crew.map((member) => rowFor(member, status, canVote)));
  if (focused) roll.querySelector<HTMLElement>(`[data-id="${focused}"]`)?.focus();
}

function rowFor(member: CrewMember, status: Status, canVote: boolean): HTMLElement {
  const { id, bird, missing } = member;
  const { ready, voted, verdict } = status.meeting!;
  const row = document.createElement("button");
  row.type = "button";
  row.dataset.id = id;
  row.disabled = !canVote || missing;
  row.className = missing ? "missing" : chosen === id ? "chosen" : "";
  row.append(portrait(bird));

  const name = document.createElement("b");
  name.textContent = BIRDS[bird]! + (id === status.you ? " (you)" : "");
  if (status.fellowWreckers.includes(id)) name.className = "fellow";
  const note = document.createElement("small");
  if (verdict) {
    const pebbles = verdict.votes.filter((vote) => vote.for === id);
    note.append(...pebbles.map((vote) => pebble(vote.from)));
    if (missing && verdict.rowed !== id) note.textContent = "missing";
  } else if (missing) note.textContent = "missing";
  else if (chosen === id) note.textContent = "press again to vote";
  else if (voted.includes(id)) note.textContent = "has voted";
  else if (ready.includes(id) && status.phase === "meeting") note.textContent = "ready";
  if (yourVote === id && !verdict) note.textContent = "your vote";
  row.append(name, note);
  row.addEventListener("click", () => cast(id));
  return row;
}

/** The first press chooses, the second one sends. A vote cannot be taken back. */
function cast(target: string): void {
  if (chosen !== target) {
    chosen = target;
  } else {
    send({ type: "vote", for: target === "nobody" ? null : target });
    yourVote = target;
    chosen = null;
  }
}

/** A small stone in the colour of the voter's coat. */
function pebble(voter: string): HTMLElement {
  const stone = document.createElement("i");
  const bird = latest!.crew.find((member) => member.id === voter)?.bird ?? 0;
  stone.className = "pebble";
  stone.style.background = coatOf(bird);
  stone.title = `The ${nameOf(voter)}'s vote`;
  return stone;
}

function showVerdict({ meeting }: Status): void {
  const { rowed, votes } = meeting!.verdict!;
  const forNobody = votes.filter((vote) => vote.for === null).length;
  setText(banner.querySelector("h2")!, rowed ? `The ${nameOf(rowed)} is rowed off the island` : "Nobody leaves tonight");
  setText(
    banner.querySelector("p")!,
    rowed
      ? "Nobody knows if that was right."
      : forNobody > 0
        ? "Not enough of you agreed on anyone."
        : "The votes are split.",
  );
  banner.dataset.rowed = String(rowed !== null);
  const boat = banner.querySelector("canvas")!;
  if (rowed) drawBoat(boat, latest!.crew.find((member) => member.id === rowed)?.bird ?? 0);
}

export function hearSaid(said: Said): void {
  bubbles.set(said.from, { text: said.text, until: performance.now() + BUBBLE_MS });
  const line = document.createElement("p");
  const bird = latest?.crew.find((member) => member.id === said.from)?.bird ?? 0;
  if (said.echo) line.className = "echo";
  const name = document.createElement("b");
  name.textContent = `${BIRDS[bird]}${said.echo ? " (Echo)" : ""} `;
  name.style.color = `color-mix(in srgb, ${coatOf(bird)} 62%, white)`;
  // textContent, never innerHTML: another player wrote this.
  const words = document.createElement("span");
  words.textContent = said.text;
  line.append(name, words);
  const atEnd = talk.scrollTop + talk.clientHeight > talk.scrollHeight - 30;
  talk.append(line);
  if (atEnd) talk.scrollTop = talk.scrollHeight;
}

/** What each bird is saying right now, to draw above its head. */
export function bubblesNow(): Map<string, string> {
  const now = performance.now();
  for (const [id, { until }] of bubbles) if (until < now) bubbles.delete(id);
  return new Map([...bubbles].map(([id, { text }]) => [id, text]));
}

const portraits = new Map<number, HTMLCanvasElement>();
const STANDING = { yaw: Math.PI / 2 - 0.5, stride: 0, walking: 0, time: 1 };

function portrait(bird: number): HTMLCanvasElement {
  const known = portraits.get(bird);
  if (known) return known;
  const picture = document.createElement("canvas");
  picture.width = picture.height = 96;
  const brush = picture.getContext("2d")!;
  brush.translate(48, 104);
  brush.scale(1.32, 1.32);
  drawBird(brush, bird, STANDING);
  portraits.set(bird, picture);
  return picture;
}

function drawBoat(picture: HTMLCanvasElement, bird: number): void {
  const brush = picture.getContext("2d")!;
  brush.setTransform(1, 0, 0, 1, 0, 0);
  brush.clearRect(0, 0, picture.width, picture.height);
  brush.scale(2, 2);
  brush.save();
  brush.translate(150, 126);
  brush.scale(1.25, 1.25);
  drawBird(brush, bird, { ...STANDING, yaw: 0.5 });
  brush.restore();
  const hull = new Path2D("M46 104 Q150 126 254 104 Q238 156 196 160 H104 Q62 156 46 104Z");
  brush.lineWidth = 6;
  brush.strokeStyle = "#141a2c";
  brush.stroke(hull);
  brush.fillStyle = "#b9824c";
  brush.fill(hull);
  brush.save();
  brush.clip(hull);
  brush.fillStyle = "#8f5f35";
  brush.fillRect(40, 136, 220, 8);
  brush.fillStyle = "#1f6f74";
  brush.fillRect(40, 146, 220, 20);
  brush.restore();
  brush.lineCap = "round";
  brush.lineWidth = 7;
  brush.beginPath();
  brush.moveTo(196, 92);
  brush.lineTo(246, 164);
  brush.stroke();
  brush.lineWidth = 3.5;
  brush.strokeStyle = "#e8c48a";
  brush.stroke();
}
