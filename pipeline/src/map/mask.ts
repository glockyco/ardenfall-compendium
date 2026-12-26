import sharp from "sharp";

// What differs between two pictures of the same ground, such as one with water and one without.

/** From this difference on a pixel is a bit covered, and from this one fully. */
const COVERED = [6, 24] as const;
/** So many pixels around one count, as a cover in the colour of the ground makes no difference. */
const AROUND = 1;

/** A square picture, three bytes for each pixel. */
export interface Pixels {
  readonly data: Buffer;
  readonly side: number;
}

export async function pixelsOf(file: string): Promise<Pixels> {
  const { data, info } = await sharp(file)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  if (info.width !== info.height) throw new Error(`${file} is no square.`);
  return { data, side: info.width };
}

/** How much of each pixel is covered in only one of the pictures, from 0 to 255. */
export function differing(one: Pixels, other: Pixels): Uint8Array {
  if (one.side !== other.side) throw new Error("The two pictures of a cell differ in size.");
  const { side } = one;
  const [least, most] = COVERED;
  const differs = new Uint8Array(side * side);
  for (let at = 0; at < differs.length; at++) {
    let far = 0;
    for (let channel = at * 3; channel < at * 3 + 3; channel++)
      far = Math.max(far, Math.abs(one.data[channel]! - other.data[channel]!));
    differs[at] = Math.round(255 * Math.min(1, Math.max(0, (far - least) / (most - least))));
  }
  // Closes the holes, and keeps the edge where it is.
  return shrunk(grown(differs, side, AROUND), side, AROUND);
}

export const grown = (values: Uint8Array, side: number, reach: number) =>
  along(along(values, side, 1, reach, Math.max), side, side, reach, Math.max);
export const shrunk = (values: Uint8Array, side: number, reach: number) =>
  along(along(values, side, 1, reach, Math.min), side, side, reach, Math.min);

/** The most or least of the values around each, `step` apart. */
function along(
  values: Uint8Array,
  side: number,
  step: number,
  reach: number,
  choose: (a: number, b: number) => number,
): Uint8Array {
  const found = new Uint8Array(values.length);
  const next = step === 1 ? side : 1;
  for (let line = 0; line < side; line++)
    for (let at = 0; at < side; at++) {
      let best = values[line * next + at * step]!;
      for (let to = Math.max(0, at - reach); to <= Math.min(side - 1, at + reach); to++)
        best = choose(best, values[line * next + to * step]!);
      found[line * next + at * step] = best;
    }
  return found;
}
