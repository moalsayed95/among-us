// The browser side: walk your own bird, send its steps, and draw everyone.
import {
  type ClientMessage,
  isRoomCode,
  type Keys,
  type ServerMessage,
  type Snapshot,
  type Status,
} from "../shared/protocol.ts";
import { lightReach } from "../shared/light.ts";
import { LOBBY_SEAT_SECONDS, SEAT_SECONDS } from "../shared/seat.ts";
import { tideAt } from "../shared/tide.ts";
import { onAction, showAction } from "./actions.ts";
import { Connection } from "./connection.ts";
import { draw } from "./draw.ts";
import { OtherBirds } from "./interpolate.ts";
import { showJobs, spotsOf } from "./jobs.ts";
import { watchKeyboard } from "./keyboard.ts";
import { onSabotage, showEmergency, trouble } from "./emergency.ts";
import { delay, onCheat, onCut, showKnown, showNumbers, use } from "./lab.ts";
import { showFate } from "./fate.ts";
import { drawLobby, isOnJetty, onHostButton, showCode, showIsland, showLobby } from "./lobby.ts";
import { bubblesNow, hearAgain, hearSaid, onMeeting, showMeeting } from "./meeting.ts";
import { delayed } from "./network.ts";
import { hideNotice, showLost, showRefused } from "./notice.ts";
import { drawOver, showOver } from "./over.ts";
import { OwnBird } from "./predict.ts";
import { showRole } from "./roles.ts";
import { keepSeat, mySeat } from "./seat.ts";
import { playSounds } from "./sounds.ts";
import { showTide } from "./tide.ts";

const canvas = document.querySelector<HTMLCanvasElement>("#game")!;
const invite = document.querySelector<HTMLButtonElement>("#invite")!;

const room = roomFromAddress();
showCode(room);
const scheme = location.protocol === "https:" ? "wss" : "ws";

let status: Status | null = null;
let latest: Snapshot | null = null;
const NO_KEYS: Keys = { up: false, down: false, left: false, right: false };
let keys = NO_KEYS;
let ownBird: OwnBird | null = null;
let otherBirds = new OtherBirds();

// Both directions go through the lab's delay, which is zero in a normal game.
const send = delayed(delay, (message: ClientMessage) => connection.send(message));
const receive = delayed(delay, (message: ServerMessage) => {
  // A status always arrives before the first snapshot that needs it.
  if (message.type === "seat") sitDown(message.secret);
  else if (message.type === "status") status = message;
  else if (message.type === "said") hearSaid(message);
  else if (message.type === "talk") hearAgain(message);
  else showSnapshot(message);
});

const connection = new Connection(`${scheme}://${location.host}/ws?room=${room}`, {
  seat: () => mySeat(room),
  onMessage: receive,
  onLost: () => {
    ownBird = null; // the picture stops: nothing we could show is still true
    const isPlaying = status !== null && status.phase !== "lobby" && status.phase !== "over";
    const seconds = status && (isPlaying ? SEAT_SECONDS : LOBBY_SEAT_SECONDS);
    showLost(seconds, () => connection.connect());
  },
  onRefused: showRefused,
});

/** Every connection begins here. What we knew before may be old, so forget it. */
function sitDown(secret: string): void {
  keepSeat(room, secret);
  status = latest = ownBird = null;
  otherBirds = new OtherBirds();
  hideNotice();
}

watchKeyboard((held) => {
  keys = held;
  if (Object.values(held).some(Boolean)) showIsland(true);
});
onCheat(() => ownBird?.cheat(150));
onCut(() => connection.cut(5000));
onHostButton((type) => send({ type }));
onAction(send);
onMeeting(send);
onSabotage(send);

let light = 0;
let lastFrame = performance.now();
function frame(now: number): void {
  const seconds = Math.max(0, now - lastFrame) / 1000;
  lastFrame = now;
  requestAnimationFrame(frame);
  if (isOnJetty()) drawLobby();
  drawOver();
  if (!status || !latest || !ownBird) return;

  if (connection.isOpen) {
    // The server ignores steps in every other phase, so do not predict any.
    const held = status.phase === "lobby" || status.phase === "roaming" ? keys : NO_KEYS;
    for (const step of ownBird.advance(seconds, held, tideAt(latest.tick))) send({ type: "input", ...step });
  }

  if (isOnJetty()) return;

  // Two clocks in one picture: you are drawn now, everyone else a moment ago.
  const { you } = status;
  const mine = latest.players.find((player) => player.id === you);
  const everyone = use.interpolation ? otherBirds.at(performance.now()) : latest.players;
  const players = everyone.filter((player) => player.id !== you);
  if (mine) players.push(use.prediction ? { ...mine, ...ownBird.position() } : mine);

  const ghost = use.ghost ? mine : undefined;
  const { fellowWreckers, lanterns, lamp, emergency } = status;
  // The server switches at once. A flame takes a moment to shrink or to grow.
  const reach = lightReach(status.role, emergency);
  light += (reach - light) * (1 - Math.exp(-8 * seconds));
  const isDark = use.dark && status.phase === "roaming" && status.alive;
  const alarms = trouble(status);
  canvas.classList.toggle("echo", !status.alive);
  draw(canvas, {
    tick: latest.tick,
    players,
    you,
    ghost,
    fellowWreckers,
    lanterns,
    spots: status.meeting ? [] : alarms.length > 0 ? alarms : spotsOf(status),
    fires: emergency?.kind === "ship" ? emergency.spots : [],
    bubbles: bubblesNow(),
    isMeeting: status.meeting !== null,
    ...(isDark && { light }),
    lamp: status.phase === "lobby" ? 1 : lamp.done / lamp.total,
  });
  showNumbers(ownBird.unconfirmed, ownBird.corrections);
}
requestAnimationFrame(frame);

function showSnapshot(snapshot: Snapshot): void {
  if (!status) return;
  latest = snapshot;
  otherBirds.add(snapshot, performance.now());
  showLobby(status);
  showRole(status, snapshot.tick);
  showTide(snapshot.tick);
  showJobs(status);
  showAction(status, snapshot);
  showEmergency(status, snapshot.tick);
  showFate(status);
  showMeeting(status, snapshot.tick);
  showOver(status);
  playSounds(status, snapshot);
  showKnown(status, snapshot);

  const mine = snapshot.players.find((player) => player.id === status!.you);
  if (!mine) return;
  ownBird ??= new OwnBird(mine, snapshot.lastStep);
  ownBird.correct(mine, snapshot.lastStep, tideAt(snapshot.tick));
}

invite.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    invite.textContent = "Link copied";
    setTimeout(() => (invite.textContent = "Copy invite link"), 2000);
  } catch {
    // The clipboard needs https or localhost. Show the link to copy by hand.
    window.prompt("Send this link to a friend:", location.href);
  }
});

/** The room code is part of the link. Without one, make a new room. */
function roomFromAddress(): string {
  const url = new URL(location.href);
  const existing = (url.searchParams.get("room") ?? "").toUpperCase();
  if (isRoomCode(existing)) return existing;

  const letters = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no I, L, O, 0 or 1
  const random = crypto.getRandomValues(new Uint8Array(5));
  const code = Array.from(random, (byte) => letters[byte % letters.length]).join("");
  url.searchParams.set("room", code);
  history.replaceState(null, "", url);
  return code;
}
