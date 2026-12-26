import { afterEach, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { evened } from "../../src/map/sea.ts";

const roots: string[] = [];
afterEach(async () => {
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true });
});

const SIDE = 150;
type Colour = readonly [number, number, number];
const SAND: Colour = [200, 170, 110];
const PAINTED: Colour = [60, 110, 130];
const BARE: Colour = [90, 95, 110];
const FLOOR: Colour = [150, 140, 100];

/** Land in the west of the first cell, and a sea whose floor has another colour in the second cell. */
async function coast() {
  const folder = await mkdtemp(join(tmpdir(), "sea-"));
  roots.push(folder);
  const draw = async (file: string, colourAt: (x: number) => Colour) => {
    const pixels = Buffer.from(
      Array.from({ length: SIDE * SIDE }, (_, at) => colourAt(at % SIDE)).flat(),
    );
    const raw = { width: SIDE, height: SIDE, channels: 3 } as const;
    await sharp(pixels, { raw }).png().toFile(join(folder, file));
  };
  const isLand = (x: number) => x < 50;
  await draw("west.png", (x) => (isLand(x) ? SAND : PAINTED));
  await draw("west-dry.png", (x) => (isLand(x) ? SAND : FLOOR));
  await draw("east.png", () => BARE);
  await draw("east-dry.png", () => FLOOR);
  const cells = [
    { x: 0, y: 0, file: "west.png", dryFile: "west-dry.png" },
    { x: 1, y: 0, file: "east.png", dryFile: "east-dry.png" },
  ];
  const seen = new Map<number, Buffer>();
  for await (const { cell, picture } of evened({ folder, cellSize: SIDE, cells }))
    seen.set(cell.x, await sharp(picture).raw().toBuffer());
  return (cell: number, x: number, y: number) =>
    [
      ...seen
        .get(cell)!
        .subarray((y * SIDE + x) * 3)
        .subarray(0, 3),
    ] as unknown as Colour;
}
const apart = (a: Colour, b: Colour) => Math.max(...a.map((value, at) => Math.abs(value - b[at]!)));

test("the open sea has one colour, whatever its floor", async () => {
  const at = await coast();
  for (const x of [100, SIDE - 1]) expect(apart(at(0, x, 75), at(1, 0, 75))).toBeLessThan(3);
  // Nor is there a line anywhere on the way there.
  for (let x = 60; x < SIDE - 1; x++) expect(apart(at(0, x, 75), at(0, x + 1, 75))).toBeLessThan(6);
});

test("the land keeps its colour, and the shallows show their floor", async () => {
  const at = await coast();
  for (const x of [0, 20, 45]) expect(apart(at(0, x, 75), SAND)).toBeLessThan(3);
  expect(apart(at(0, 53, 75), PAINTED)).toBeLessThan(apart(at(0, 140, 75), PAINTED) + 1);
  expect(apart(at(0, 53, 75), at(0, 140, 75))).toBeGreaterThan(3);
});
