// Signal flags. Ships have spelled out letters with these for over a century, so
// a room code can hang on the jetty as a real hoist. Every flag is 60 by 60.
import { FOAM as W, INK, LAMP as Y } from "./brush.ts";

const K = "#16211d";
const R = "#cf3f3a";
const B = "#2f63ad";

const SQUARE = "M0 0H60V60H0Z";
const SWALLOWTAIL = "M0 0H60L44 30L60 60H0Z";

const rect = (x: number, y: number, width: number, height: number, fill: string) =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}"/>`;
const path = (d: string, fill: string) => `<path d="${d}" fill="${fill}"/>`;
const line = (d: string, colour: string, width: number) =>
  `<path d="${d}" stroke="${colour}" stroke-width="${width}"/>`;
const across = (...colours: string[]) =>
  colours.map((fill, i) => rect(0, (i * 60) / colours.length, 60, 60 / colours.length + 0.5, fill)).join("");
const upright = (...colours: string[]) =>
  colours.map((fill, i) => rect((i * 60) / colours.length, 0, 60 / colours.length + 0.5, 60, fill)).join("");
const quarters = (a: string, b: string, c: string, d: string) =>
  rect(0, 0, 60, 60, a) + rect(30, 0, 30, 30, b) + rect(0, 30, 30, 30, c) + rect(30, 30, 30, 30, d);
const disc = (field: string, fill: string) => rect(0, 0, 60, 60, field) + `<circle cx="30" cy="30" r="14" fill="${fill}"/>`;
const cross = (field: string, colour: string) => rect(0, 0, 60, 60, field) + line("M30 0V60M0 30H60", colour, 14);
const saltire = (field: string, colour: string) => rect(0, 0, 60, 60, field) + line("M0 0L60 60M60 0L0 60", colour, 12);

const FLAGS: Record<string, string> = {
  A: upright(W, B),
  B: rect(0, 0, 60, 60, R),
  C: across(B, W, R, W, B),
  D: across(Y, B, B, Y),
  E: across(B, R),
  F: rect(0, 0, 60, 60, W) + path("M30 0L60 30L30 60L0 30Z", R),
  G: upright(Y, B, Y, B, Y, B),
  H: upright(W, R),
  I: disc(Y, K),
  J: across(B, W, B),
  K: upright(Y, B),
  L: quarters(Y, K, K, Y),
  M: saltire(B, W),
  N: [0, 1, 2, 3].flatMap((row) => [0, 1, 2, 3].map((x) => rect(x * 15, row * 15, 15.5, 15.5, (x + row) % 2 ? W : B))).join(""),
  O: rect(0, 0, 60, 60, R) + path("M0 0L60 60H0Z", Y),
  P: rect(0, 0, 60, 60, B) + rect(18, 18, 24, 24, W),
  Q: rect(0, 0, 60, 60, Y),
  R: cross(R, Y),
  S: rect(0, 0, 60, 60, W) + rect(18, 18, 24, 24, B),
  T: upright(R, W, B),
  U: quarters(R, W, W, R),
  V: saltire(W, R),
  W: rect(0, 0, 60, 60, B) + rect(11, 11, 38, 38, W) + rect(21, 21, 18, 18, R),
  X: cross(W, B),
  Y: rect(0, 0, 60, 60, Y) + line("M-6 18L18 -6M-6 42L42 -6M-6 66L66 -6M18 66L66 18M42 66L66 42", R, 8.5),
  Z: path("M0 0H60L30 30Z", Y) + path("M60 0V60L30 30Z", B) + path("M0 60H60L30 30Z", R) + path("M0 0V60L30 30Z", K),
  0: upright(Y, R, Y),
  1: disc(W, R),
  2: disc(B, W),
  3: upright(R, W, B),
  4: cross(R, W),
  5: upright(Y, B),
  6: across(K, W),
  7: across(Y, R),
  8: cross(W, R),
  9: quarters(W, K, R, Y),
};

/** The flag for one letter or digit, as SVG. Digits fly on tapered flags. */
export function flag(letter: string, id: string): string {
  const isDigit = /\d/.test(letter);
  const outline = isDigit ? "M0 0L60 11V49L0 60Z" : "AB".includes(letter) ? SWALLOWTAIL : SQUARE;
  return `<svg viewBox="-3 -3 66 66" aria-hidden="true">
    <clipPath id="${id}"><path d="${outline}"/></clipPath>
    <g clip-path="url(#${id})" fill="none">${FLAGS[letter] ?? rect(0, 0, 60, 60, W)}</g>
    <path d="${outline}" fill="none" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  </svg>`;
}
