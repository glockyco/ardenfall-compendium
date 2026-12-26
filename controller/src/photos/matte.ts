import sharp from "sharp";
import type { Light } from "./judge";

/** A model cut out of its pictures on black and on white. */
export interface Cutout {
  /** Red, green, blue and alpha of each pixel, from the top left. */
  pixels: Buffer;
  width: number;
  height: number;
  measured: Measured;
}

export interface Measured {
  /** The longer side of what is drawn, as a share of the picture. */
  fills: number;
  /** The sides of the picture that the model touches. */
  touches: { top: boolean; bottom: boolean; upperSides: boolean; lowerSides: boolean };
  /** The share of what is drawn that hangs apart from the largest piece. */
  apart: number;
  /** Of the drawn pixels only, as the game has lit them. */
  light: Light;
  /**
   * How far the outline of the finished picture stands out from the page, as the middle of its contrasts. 1 is no
   * difference, as in the contrast ratio of WCAG.
   */
  outline: number;
  /** How the dark colours were brightened. 1 is not at all. */
  lift: number;
  /** The share in the pink that the engine draws where a material is missing. */
  missing: number;
}

/** The usual brightening of the dark colours, and the most that a black model gets. Less is brighter. */
export interface Lift {
  usual: number;
  most: number;
}

/**
 * The light on people, who stand before a sun on the site and not on the dark page: more of it on everything, and
 * fuller colours. Black hair and clothes stay black, as in the photos.
 */
export interface Glow {
  gain: number;
  saturation: number;
}

/** An outline from this contrast on is easy to see. */
const CLEAR_OUTLINE = 1.5;

/** The lighter of the two grounds on which the site shows models. The other one is further from every model. */
const PAGE = [0x33, 0x13, 0x18] as const;

/** Less opacity than this is noise of the two drawings. */
const LEAST = 0.02;
/** The space around a whole model, as a share of its longer side. */
const MARGIN = 0.04;

/** From the number in a file to an amount of light, and back. */
const LIGHT = Float32Array.from({ length: 256 }, (_, value) => {
  const share = value / 255;
  return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
});
const toValue = (light: number) =>
  Math.round(
    255 *
      Math.min(
        1,
        light <= 0.0031308 ? light * 12.92 : 1.055 * Math.max(0, light) ** (1 / 2.4) - 0.055,
      ),
  );

const lightOf = (red: number, green: number, blue: number) =>
  0.2126 * LIGHT[red]! + 0.7152 * LIGHT[green]! + 0.0722 * LIGHT[blue]!;

/**
 * Finds colour and transparency of each pixel. What is opaque looks the same on both grounds, and what is clear
 * shows the ground. The difference tells how much of it comes through, also at edges and for smoke or glass.
 *
 * The lift brightens the dark colours and hardly the pale ones, without changing the hue. A black model gets more
 * of it, until its outline stands out from the page.
 */
export async function cutOut(black: string, white: string, finish: Lift | Glow): Promise<Cutout> {
  const [dark, bright] = await Promise.all([raw(black), raw(white)]);
  const { width, height } = dark.info;
  if (bright.info.width !== width || bright.info.height !== height)
    throw new Error("The pictures on black and on white differ in size.");
  const pixels = Buffer.alloc(width * height * 4);
  for (let at = 0; at < width * height; at++) {
    let clear = 0;
    for (let channel = 0; channel < 3; channel++)
      clear += LIGHT[bright.data[at * 3 + channel]!]! - LIGHT[dark.data[at * 3 + channel]!]!;
    const alpha = Math.min(1, Math.max(0, 1 - clear / 3));
    if (alpha < LEAST) continue;
    for (let channel = 0; channel < 3; channel++)
      pixels[at * 4 + channel] = toValue(LIGHT[dark.data[at * 3 + channel]!]! / alpha);
    pixels[at * 4 + 3] = Math.round(255 * alpha);
  }
  const measured = measure(pixels, width, height);
  if ("gain" in finish) {
    const lit = glowing(pixels, finish);
    const outline = outlineOf(lit, width, height);
    return { pixels: lit, width, height, measured: { ...measured, outline, lift: 1 } };
  }
  const { usual, most } = finish;
  for (let lift = usual; ; lift = Math.max(most, lift - 0.05)) {
    const bright = brightened(pixels, lift);
    const outline = outlineOf(bright, width, height);
    if (outline < CLEAR_OUTLINE && lift > most) continue;
    return { pixels: bright, width, height, measured: { ...measured, outline, lift } };
  }
}

function brightened(pixels: Buffer, lift: number): Buffer {
  const bright = Buffer.from(pixels);
  const factors = Float32Array.from({ length: 256 }, (_, value) =>
    value === 0 ? 1 : (255 * (value / 255) ** lift) / value,
  );
  for (let at = 0; at < pixels.length; at += 4) {
    const factor = factors[Math.max(pixels[at]!, pixels[at + 1]!, pixels[at + 2]!)]!;
    for (let channel = 0; channel < 3; channel++)
      bright[at + channel] = Math.round(pixels[at + channel]! * factor);
  }
  return bright;
}

/** From here on, what is bright comes closer to white without reaching it. */
const SHOULDER = 0.8;

export function glowing(pixels: Buffer, { gain, saturation }: Glow): Buffer {
  const lit = Buffer.from(pixels);
  const factors = Float32Array.from({ length: 256 }, (_, value) => {
    const share = (value / 255) * gain;
    const rest = 1 - SHOULDER;
    const kept = share <= SHOULDER ? share : 1 - rest * Math.exp((SHOULDER - share) / rest);
    return value === 0 ? 1 : (255 * kept) / value;
  });
  for (let at = 0; at < pixels.length; at += 4) {
    const [red, green, blue] = [pixels[at]!, pixels[at + 1]!, pixels[at + 2]!];
    const factor = factors[Math.max(red, green, blue)]!;
    const grey = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    for (let channel = 0; channel < 3; channel++) {
      const value = grey + (pixels[at + channel]! - grey) * saturation;
      lit[at + channel] = Math.round(Math.min(255, Math.max(0, value * factor)));
    }
  }
  return lit;
}

function outlineOf(pixels: Buffer, width: number, height: number): number {
  const isSolid = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < width && y < height && pixels[(y * width + x) * 4 + 3]! > 200;
  const page = lightOf(...PAGE);
  const deep = Math.max(1, Math.round(Math.max(width, height) / 256));
  const found: number[] = [];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      if (!isSolid(x, y)) continue;
      if (
        isSolid(x - deep, y) &&
        isSolid(x + deep, y) &&
        isSolid(x, y - deep) &&
        isSolid(x, y + deep)
      )
        continue;
      const at = (y * width + x) * 4;
      const light = lightOf(pixels[at]!, pixels[at + 1]!, pixels[at + 2]!);
      found.push((Math.max(light, page) + 0.05) / (Math.min(light, page) + 0.05));
    }
  return found.toSorted((a, b) => a - b)[found.length >> 1] ?? 1;
}

/** The picture turned clockwise. A pixel at the edge keeps its colour and only gets more transparent. */
export async function turned(cutout: Cutout, degrees: number): Promise<Cutout> {
  if (degrees === 0) return cutout;
  const { width, height } = cutout;
  const weighted = Buffer.from(cutout.pixels);
  for (let at = 0; at < weighted.length; at += 4)
    for (let channel = 0; channel < 3; channel++)
      weighted[at + channel] = Math.round((weighted[at + channel]! * weighted[at + 3]!) / 255);
  const { data: pixels, info } = await sharp(weighted, { raw: { width, height, channels: 4 } })
    .rotate(degrees, { background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .raw()
    .toBuffer({ resolveWithObject: true });
  for (let at = 0; at < pixels.length; at += 4)
    for (let channel = 0; channel < 3 && pixels[at + 3]! > 0; channel++)
      pixels[at + channel] = Math.min(
        255,
        Math.round((pixels[at + channel]! * 255) / pixels[at + 3]!),
      );
  return { ...cutout, pixels, width: info.width, height: info.height };
}

/** Writes the picture. A whole model loses the empty space around it, and a bust keeps its square. */
export async function writeCutout(
  { pixels, width, height }: Cutout,
  file: string,
  size: number,
  isWhole: boolean,
): Promise<{ width: number; height: number }> {
  let picture = sharp(pixels, { raw: { width, height, channels: 4 } });
  if (isWhole) {
    const box = boxOf(pixels, width, height);
    if (box === null) throw new Error("There is nothing to write.");
    const across = box.right - box.left + 1;
    const down = box.bottom - box.top + 1;
    const space = Math.round(MARGIN * Math.max(across, down));
    const clear = { r: 0, g: 0, b: 0, alpha: 0 };
    // Trimmed first, because sharp would extend before it extracts.
    picture = sharp(
      await picture
        .extract({ left: box.left, top: box.top, width: across, height: down })
        .png()
        .toBuffer(),
    ).extend({ top: space, bottom: space, left: space, right: space, background: clear });
    picture = sharp(await picture.png().toBuffer());
  }
  const { width: wide, height: high } = await picture
    .resize(size, size, { fit: "inside", withoutEnlargement: true })
    .png({ compressionLevel: 9 })
    .toFile(file);
  return { width: wide, height: high };
}

function measure(
  pixels: Buffer,
  width: number,
  height: number,
): Omit<Measured, "outline" | "lift"> {
  const box = boxOf(pixels, width, height);
  const seen = (x: number, y: number) => pixels[(y * width + x) * 4 + 3]! > 25;
  const row = (y: number) => range(width).some((x) => seen(x, y));
  const sides = (from: number, to: number) =>
    range(to - from).some((step) => seen(0, from + step) || seen(width - 1, from + step));
  const middle = height >> 1;

  let count = 0;
  let sum = 0;
  let squares = 0;
  let dark = 0;
  let pale = 0;
  let pink = 0;
  for (let at = 0; at < pixels.length; at += 4) {
    if (pixels[at + 3]! < 128) continue;
    const [red, green, blue] = [pixels[at]!, pixels[at + 1]!, pixels[at + 2]!];
    const value = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    count++;
    sum += value;
    squares += value * value;
    if (value < 8) dark++;
    if (red > 200 && blue > 200 && green < 60) pink++;
    const least = Math.min(red, green, blue);
    if (least > 200 && Math.max(red, green, blue) - least < 25) pale++;
  }
  const mean = count === 0 ? 0 : sum / count;
  return {
    fills:
      box === null
        ? 0
        : Math.max((box.right - box.left + 1) / width, (box.bottom - box.top + 1) / height),
    touches: {
      top: row(0),
      bottom: row(height - 1),
      upperSides: sides(0, middle),
      lowerSides: sides(middle, height),
    },
    apart: apartOf(pixels, width, height),
    missing: count === 0 ? 0 : pink / count,
    light: {
      mean,
      contrast: count === 0 ? 0 : Math.sqrt(Math.max(0, squares / count - mean * mean)),
      black: count === 0 ? 0 : dark / count,
      white: count === 0 ? 0 : pale / count,
    },
  };
}

/** Joins the pixels that touch, on a coarse grid, so that thin gaps don't part a model. */
function apartOf(pixels: Buffer, width: number, height: number): number {
  const cell = Math.max(1, Math.round(Math.max(width, height) / 128));
  const across = Math.ceil(width / cell);
  const down = Math.ceil(height / cell);
  const weight = new Uint32Array(across * down);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (pixels[(y * width + x) * 4 + 3]! > 64)
        weight[Math.floor(y / cell) * across + Math.floor(x / cell)]!++;
  const total = weight.reduce((sum, value) => sum + value, 0);
  let largest = 0;
  for (let start = 0; start < weight.length; start++) {
    if (weight[start] === 0) continue;
    let piece = 0;
    const open = [start];
    for (let at = open.pop(); at !== undefined; at = open.pop()) {
      if (weight[at] === 0) continue;
      piece += weight[at]!;
      weight[at] = 0;
      const x = at % across;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const next = at + dy * across + dx;
          if (x + dx >= 0 && x + dx < across && next >= 0 && next < weight.length) open.push(next);
        }
    }
    largest = Math.max(largest, piece);
  }
  return total === 0 ? 0 : 1 - largest / total;
}

function boxOf(pixels: Buffer, width: number, height: number) {
  let box: { left: number; top: number; right: number; bottom: number } | null = null;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      if (pixels[(y * width + x) * 4 + 3]! < 13) continue;
      box ??= { left: x, top: y, right: x, bottom: y };
      box.left = Math.min(box.left, x);
      box.right = Math.max(box.right, x);
      box.bottom = y;
    }
  return box;
}

function raw(file: string) {
  return sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
}

function range(length: number): number[] {
  return Array.from({ length }, (_, index) => index);
}
