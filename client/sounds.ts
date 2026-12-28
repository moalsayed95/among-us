// Every sound is made here from tones and noise. There are no recordings.
import type { PlayerView, Snapshot, Status } from "../shared/protocol.ts";
import { tideAt } from "../shared/tide.ts";

const button = document.querySelector<HTMLButtonElement>("#sound")!;
let audio: AudioContext | null = null;
let isOn = true;

// Browsers stay silent until the first click or key press.
for (const type of ["pointerdown", "keydown"] as const) {
  window.addEventListener(type, () => (audio ??= new AudioContext()).resume(), { passive: true });
}
button.addEventListener("click", () => {
  isOn = !isOn;
  button.textContent = isOn ? "Sound on" : "Sound off";
  button.blur();
});

/** One tone that starts at once and dies away. */
function tone(pitch: number, seconds: number, loud: number, wait = 0, slide = 1): void {
  if (!audio || !isOn) return;
  const start = audio.currentTime + wait;
  const wave = audio.createOscillator();
  const volume = audio.createGain();
  wave.frequency.setValueAtTime(pitch, start);
  wave.frequency.exponentialRampToValueAtTime(pitch * slide, start + seconds);
  volume.gain.setValueAtTime(0, start);
  volume.gain.linearRampToValueAtTime(loud, start + 0.008);
  volume.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  wave.connect(volume).connect(audio.destination);
  wave.start(start);
  wave.stop(start + seconds);
}

/** Water: noise through a filter that opens and closes. */
function water(seconds: number, loud: number, from: number, to: number): void {
  if (!audio || !isOn) return;
  const noise = audio.createBuffer(1, audio.sampleRate * seconds, audio.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const source = audio.createBufferSource();
  source.buffer = noise;
  const filter = audio.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(from, audio.currentTime);
  filter.frequency.exponentialRampToValueAtTime(to, audio.currentTime + seconds);
  const volume = audio.createGain();
  volume.gain.setValueAtTime(loud, audio.currentTime);
  volume.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + seconds);
  source.connect(filter).connect(volume).connect(audio.destination);
  source.start();
}

// A bell is a low hum with higher tones that do not quite fit together.
function bell(strokes: number): void {
  for (let i = 0; i < strokes; i++) {
    const wait = i * 0.72;
    for (const [ratio, loud, long] of [[1, 0.2, 2.6], [2.02, 0.13, 1.8], [2.76, 0.09, 1.2], [5.4, 0.05, 0.6]] as const) {
      tone(218 * ratio, long, loud, wait);
    }
  }
}

/** A foghorn: two low, rough notes. */
function horn(): void {
  for (const [i, pitch] of [104, 78].entries()) {
    for (const [ratio, loud] of [[1, 0.2], [2.01, 0.1], [3.02, 0.05]] as const) tone(pitch * ratio, 1.3, loud, i * 1.0, 0.97);
  }
}

let before: { status: Status; tick: number; players: PlayerView[] } | null = null;

/** Compare with a moment ago, and play what changed. */
export function playSounds(status: Status, { tick, players }: Snapshot): void {
  const last = before;
  before = { status, tick, players };
  if (!last || last.status.phase === "lobby") return;

  if (tideAt(last.tick) !== tideAt(tick) && status.phase !== "lobby") water(2.6, 0.22, 260, 900);
  if (last.status === status) return;

  if (status.meeting && !last.status.meeting) bell(status.meeting.lantern ? 4 : 2);
  if (status.outcome && !last.status.outcome) {
    const notes = status.outcome.winner === "keeper" ? [392, 494, 587, 784] : [330, 311, 247, 165];
    notes.forEach((note, i) => tone(note, 0.9, 0.14, i * 0.2));
  }
  const voted = (s: Status) => s.meeting?.voted.length ?? 0;
  if (voted(status) > voted(last.status)) tone(520, 0.09, 0.2, 0, 0.6);

  const began = status.emergency && !last.status.emergency ? status.emergency.kind : null;
  if (began === "ship") horn();
  if (began === "oil") {
    water(1.4, 0.35, 500, 160);
    [294, 247, 196].forEach((note, i) => tone(note, 0.5, 0.12, i * 0.16));
  }
  const fixed = (s: Status) => s.emergency?.spots.filter((spot) => spot.fixed).length ?? 0;
  const isOver = last.status.emergency && !status.emergency && status.phase === "roaming";
  if (isOver) [392, 523, 659].forEach((note, i) => tone(note, 0.5, 0.13, i * 0.11));
  else if (fixed(status) > fixed(last.status)) tone(392, 0.4, 0.13);

  const steps = (s: Status) => s.jobs.reduce((sum, job) => sum + job.step, 0);
  if (steps(status) > steps(last.status)) {
    tone(523, 0.25, 0.12);
    tone(784, 0.4, 0.12, 0.11);
  }

  // Only a splash you saw. A lantern that you find later fell in silence.
  for (const { id } of status.lanterns) {
    const isNew = !last.status.lanterns.some((lantern) => lantern.id === id);
    if (isNew && last.players.some((player) => player.id === id)) water(0.8, 0.5, 1400, 240);
  }
}
