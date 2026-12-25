// Judges what the canvas of a map shows. The places that the page reports aren't enough, because Firefox has
// painted a map in the wrong place while they were right.
import { expect, type Locator, type Page } from "@playwright/test";
import sharp from "sharp";
import { lines, pins } from "../src/lib/guide/content.ts";
import { mapImage } from "../src/lib/map/area.ts";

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

/** Expects the ground and the ways of the guide where its pins say, and counts the ways that show enough. */
export async function expectGuideTogether(page: Page) {
  const pane = page.getByRole("region", { name: "Map of the quest" });
  await pane.scrollIntoViewIfNeeded();
  const { spots, covers } = await pane.evaluate((node) => {
    const { left, top } = node.getBoundingClientRect();
    const boxOf = (part: Element, more = 0) => {
      const box = part.getBoundingClientRect();
      return {
        left: box.left - left - more,
        right: box.right - left + more,
        top: box.top - top - more,
        bottom: box.bottom - top + more,
      };
    };
    return {
      spots: [...node.querySelectorAll<HTMLElement>(".pin")].map((pin) => {
        const box = boxOf(pin);
        return {
          id: pin.dataset.name,
          x: (box.left + box.right) / 2,
          y: (box.top + box.bottom) / 2,
        };
      }),
      // The outlines of pins and the shadows of names reach further than their boxes.
      covers: [
        ...node.querySelectorAll(".pin, .name, .place, button"),
        document.querySelector("header")!,
      ].map((part) => boxOf(part, 16)),
    };
  });
  const { at, width, height } = await pixelsOf(await pane.screenshot({ scale: "css" }));
  const placed = pins.map((pin) => ({ ...pin, here: spots.find(({ id }) => id === pin.id)! }));
  const [west, east] = [
    placed.reduce((a, b) => (b.x < a.x ? b : a)),
    placed.reduce((a, b) => (b.x > a.x ? b : a)),
  ];
  const scale = (east.here.x - west.here.x) / (east.x - west.x);
  const place = (x: number, y: number): Point => ({
    x: west.here.x + (x - west.x) * scale,
    y: west.here.y - (y - west.y) * scale,
  });
  for (const { id, x, y, here } of placed) {
    const spot = place(x, y);
    expect(Math.hypot(here.x - spot.x, here.y - spot.y), `the pin ${id}`).toBeLessThan(2);
  }
  /** Whether the canvas shows here: not under a name, and not where the map fades out, at the left or below. */
  const isFree = ({ x, y }: Point) =>
    x > 76 &&
    x < width - 4 &&
    y > 4 &&
    y < height - 64 &&
    !covers.some(({ left, right, top, bottom }) => x > left && x < right && y > top && y < bottom);

  // The ground is like the picture file here, and less so a few pixels beside.
  const picture = await sharp("src/lib/assets/map-1560.avif").toBuffer();
  const file = await pixelsOf(picture);
  const units = (mapImage.east - mapImage.west) / file.width;
  const likeness = (shift: number) => {
    const pairs: [number, number][] = [];
    for (let x = 80; x < width; x += 9)
      for (let y = 6; y < height; y += 9) {
        if (!isFree({ x, y })) continue;
        const column = (west.x + (x + shift - west.here.x) / scale - mapImage.west) / units;
        const row = (mapImage.north - (west.y - (y + shift - west.here.y) / scale)) / units;
        if (column < 0 || row < 0 || column >= file.width || row >= file.height) continue;
        const sum = ([red, green, blue]: Colour) => red + green + blue;
        pairs.push([sum(at(x, y)), sum(file.at(column, row))]);
      }
    expect(pairs.length, "points of the ground").toBeGreaterThan(200);
    const mean = (side: 0 | 1) => pairs.reduce((all, pair) => all + pair[side], 0) / pairs.length;
    const [a, b] = [mean(0), mean(1)];
    const total = (of: (p: number, q: number) => number) =>
      pairs.reduce((all, [p, q]) => all + of(p - a, q - b), 0);
    return total((p, q) => p * q) / Math.sqrt(total((p) => p * p) * total((_, q) => q * q));
  };
  const here = likeness(0);
  expect(here, "the ground follows its picture").toBeGreaterThan(0.3);
  expect(here, "the ground fits best here").toBeGreaterThan(Math.max(likeness(6), likeness(-6)));

  // Each way is a row of dots on a dark band.
  let judged = 0;
  for (const { id, tone, points } of lines) {
    const colour = await colourOf(page, `--tone-${tone}`);
    const found = { dot: 0, dark: 0, neither: 0 };
    for (const [index, from] of points.slice(0, -1).entries()) {
      const [a, b] = [place(...from), place(...points[index + 1]!)];
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      for (let way = 0; way < length; way++) {
        const spot = {
          x: a.x + ((b.x - a.x) * way) / length,
          y: a.y + ((b.y - a.y) * way) / length,
        };
        if (!isFree(spot)) continue;
        const near = [-1, 0, 1].flatMap((dx) =>
          [-1, 0, 1].map((dy) => at(spot.x + dx, spot.y + dy)),
        );
        if (near.some((pixel) => away(pixel, colour) < 60)) found.dot++;
        else if (near.some((pixel) => Math.max(...pixel) < 70)) found.dark++;
        else found.neither++;
      }
    }
    const total = found.dot + found.dark + found.neither;
    if (total < 24) continue;
    judged++;
    const isThere = found.neither <= 0.1 * total && found.dot >= 0.25 * total;
    expect(isThere, `the way "${id}": ${JSON.stringify(found)}`).toBe(true);
  }
  return judged;
}
