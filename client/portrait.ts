// Small pictures of a bird's head and shoulders, for lists.
import { drawBird, headOf } from "./art/bird.ts";

/** Looking a little to the side, standing still. */
export const STANDING = { yaw: Math.PI / 2 - 0.5, stride: 0, walking: 0, time: 1 };

const SIZE = 128;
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
  // Some birds are half as tall again as others, so aim at the head.
  const { up } = headOf(bird);
  brush.scale(SIZE / 72, SIZE / 72);
  brush.translate(30, 30 + up);
  drawBird(brush, bird, STANDING);
  pictures.set(bird, picture);
  return picture;
}
