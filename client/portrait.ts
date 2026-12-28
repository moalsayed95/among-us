// Small pictures of a bird, for lists.
import { drawBird } from "./art/bird.ts";

/** Looking a little to the side, standing still. */
export const STANDING = { yaw: Math.PI / 2 - 0.5, stride: 0, walking: 0, time: 1 };

const SIZE = 256; // sharp at 128 CSS pixels on a good screen
const pictures = new Map<number, HTMLCanvasElement>();

/** A new copy each time, because an element can only be in one place on the page. */
export function portrait(bird: number): HTMLCanvasElement {
  const copy = document.createElement("canvas");
  copy.width = copy.height = SIZE;
  copy.getContext("2d")!.drawImage(paint(bird), 0, 0);
  return copy;
}

function paint(bird: number): HTMLCanvasElement {
  const known = pictures.get(bird);
  if (known) return known;
  const picture = document.createElement("canvas");
  picture.width = picture.height = SIZE;
  const brush = picture.getContext("2d")!;
  // The Heron is half as tall again as the Petrel, so leave room for its head.
  brush.scale(SIZE / 96, SIZE / 96);
  brush.translate(46, 89);
  brush.scale(0.88, 0.88);
  drawBird(brush, bird, STANDING);
  pictures.set(bird, picture);
  return picture;
}
