import { differing, pixelsOf, shrunk } from "./mask.ts";

// Great roots and the roofs of caves hang above the ground that a map has to show. A player finds the way by them,
// so the map hints at them: a line around each, and a breath of its colour over the ground.

/** The width of the line, in pixels. */
const LINE = 4;
/** How much of the landmark's own colour lies over the ground, and how much on the line. */
const [INSIDE, EDGE] = [0.16, 0.6];
/** The line is darker than the landmark, so that it stands out from sand and grass. */
const DARKER = 0.7;

/** Draws the landmarks of `marked` that `plain` lacks onto the pixels of the same cell. */
export async function hint(pixels: Buffer, plain: string, marked: string): Promise<void> {
  const [without, own] = await Promise.all([pixelsOf(plain), pixelsOf(marked)]);
  const cover = differing(own, without);
  const inner = shrunk(cover, own.side, LINE);
  for (let at = 0; at < cover.length; at++) {
    if (cover[at] === 0) continue;
    const line = (cover[at]! - inner[at]!) / 255;
    const body = inner[at]! / 255;
    for (let channel = at * 3; channel < at * 3 + 3; channel++) {
      const colour = own.data[channel]!;
      const drawn = pixels[channel]!;
      pixels[channel] = Math.round(
        drawn + (colour - drawn) * INSIDE * body + (colour * DARKER - drawn) * EDGE * line,
      );
    }
  }
}
