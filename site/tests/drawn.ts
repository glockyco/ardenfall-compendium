// Judges what the canvas of a map shows. The places that the page reports aren't enough, because Firefox has
// painted a map in the wrong place while they were right.
import { expect, type Locator, type Page } from "@playwright/test";
import sharp from "sharp";

type Colour = readonly [red: number, green: number, blue: number];
interface Point {
  x: number;
  y: number;
}

async function pixelsOf(shot: Buffer) {
  const { data, info } = await sharp(shot)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const at = (x: number, y: number): Colour => {
    const start = (Math.floor(y) * info.width + Math.floor(x)) * 3;
    return [data[start]!, data[start + 1]!, data[start + 2]!];
  };
  return { at, width: info.width, height: info.height };
}
const away = (a: Colour, b: Colour) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** A colour of app.css, such as `--ink`. */
const colourOf = (page: Page, name: string) =>
  page.evaluate((name) => {
    const hex = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  }, name) as Promise<unknown> as Promise<Colour>;

/** The lines of the invented ground, one every 100 metres. */
const GRID: Colour = [90, 60, 220];

/** Expects a mark in this place of the pane, and a crossing of two lines of the invented ground under it. */
export async function expectOnCrossing(pane: Locator, colour: string, expected: Point) {
  const fill = await colourOf(pane.page(), colour);
  const { at, width, height } = await pixelsOf(await pane.screenshot({ scale: "css" }));
  const reach = 60;
  const box = {
    left: Math.max(0, Math.round(expected.x) - reach),
    right: Math.min(width, Math.round(expected.x) + reach),
    top: Math.max(0, Math.round(expected.y) - reach),
    bottom: Math.min(height, Math.round(expected.y) + reach),
  };
  const mark: Point[] = [];
  const [columns, rows] = [new Map<number, number>(), new Map<number, number>()];
  for (let y = box.top; y < box.bottom; y++)
    for (let x = box.left; x < box.right; x++) {
      const pixel = at(x, y);
      // Its name begins right below it, in the same colour.
      const isNear = Math.hypot(x - expected.x, y - expected.y) < 18;
      if (isNear && away(pixel, fill) < 40) mark.push({ x, y });
      if (away(pixel, GRID) > 40) continue;
      columns.set(x, (columns.get(x) ?? 0) + 1);
      rows.set(y, (rows.get(y) ?? 0) + 1);
    }
  const middle = (all: number[]) => (Math.min(...all) + Math.max(...all) + 1) / 2;
  /** The middle of the line that runs through most of the box. */
  const line = (counts: Map<number, number>) => {
    const most = Math.max(0, ...counts.values());
    return middle([...counts].flatMap(([spot, count]) => (count > most / 2 ? [spot] : [])));
  };
  // A mark is a filled disc. The letters of a name cover much less.
  expect(mark.length, "pixels of a mark").toBeGreaterThan(330);
  const [x, y] = [middle(mark.map((spot) => spot.x)), middle(mark.map((spot) => spot.y))];
  expect(Math.abs(x - expected.x), "the mark, to the side").toBeLessThan(3);
  expect(Math.abs(y - expected.y), "the mark, up or down").toBeLessThan(3);
  expect(Math.abs(line(columns) - x), "the ground, to the side").toBeLessThan(2.5);
  expect(Math.abs(line(rows) - y), "the ground, up or down").toBeLessThan(2.5);
}

/** How many pixels around a point of the pane have a colour, such as those of the ring at a mark. */
export async function pixelsNear(pane: Locator, colour: string, { x, y }: Point): Promise<number> {
  const fill = await colourOf(pane.page(), colour);
  const { at } = await pixelsOf(await pane.screenshot({ scale: "css" }));
  const reach = Array.from({ length: 60 }, (_, step) => step - 30);
  return reach.flatMap((right) => reach.filter((down) => away(at(x + right, y + down), fill) < 40)).length; // prettier-ignore
}

/** How many pixels lie between two lines of the invented ground, which tells how close the map is. */
export async function lineDistance(pane: Locator): Promise<number> {
  const { at, width, height } = await pixelsOf(await pane.screenshot({ scale: "css" }));
  const share = (x: number) => {
    let count = 0;
    for (let y = 0; y < height; y++) count += Number(away(at(x, y), GRID) < 60);
    return count / height;
  };
  const lines = Array.from({ length: width }, (_, x) => x).filter((x) => share(x) > 0.3 && share(x - 1 < 0 ? 0 : x - 1) <= 0.3); // prettier-ignore
  return lines.length < 2 ? 0 : (lines.at(-1)! - lines[0]!) / (lines.length - 1);
}

/** How bright the map is at a point of the pane, which tells two grounds apart. */
export async function brightnessAt(pane: Locator, { x, y }: Point): Promise<number> {
  const { at } = await pixelsOf(await pane.screenshot({ scale: "css" }));
  return Math.max(...at(x, y));
}
