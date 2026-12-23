import { afterEach, describe, expect, it } from "bun:test";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { writeBasemap } from "../src/map/basemap.ts";

const PIXELS = 64;
const RED = { r: 220, g: 20, b: 20 };
const GREEN = { r: 20, g: 220, b: 20 };
const BLUE = { r: 20, g: 20, b: 220 };
const YELLOW = { r: 220, g: 220, b: 20 };

type Color = typeof RED;
/** The colour of each cell of a grid of two by two, or null where nothing was drawn. */
type Cells = Record<"southWest" | "southEast" | "northWest" | "northEast", Color | null>;

const COLORS: Cells = { southWest: RED, southEast: GREEN, northWest: BLUE, northEast: YELLOW };

const roots: string[] = [];
afterEach(async () => {
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true });
});

async function capture(cells: Partial<Cells>, offset = 0) {
  const root = await mkdtemp(join(tmpdir(), "basemap-"));
  roots.push(root);
  const captureDir = join(root, "capture");
  await mkdir(join(captureDir, "assets"), { recursive: true });
  const tiles = [];
  for (const [place, color] of Object.entries(cells)) {
    const cellX = offset + (place.endsWith("East") ? 1 : 0);
    const cellY = offset + (place.startsWith("north") ? 1 : 0);
    const png = await sharp({
      create: { width: PIXELS, height: PIXELS, channels: 3, background: color ?? "black" },
    })
      .png()
      .toBuffer();
    const path = `assets/${place}.png`;
    await writeFile(join(captureDir, path), png);
    const hash = createHash("sha256").update(png).digest("hex");
    tiles.push({ cellX, cellY, hash, path, empty: color === null });
  }
  const inputs = {
    mapId: "overworld",
    gameVersion: "1.0",
    gridOffsetX: offset,
    gridOffsetY: offset,
    gridSizeX: 2,
    gridSizeY: 2,
    cellSize: 32,
    pixelsPerCell: PIXELS,
    pixelsPerUnit: PIXELS / 32,
  };
  await writeFile(join(captureDir, "map-capture-one.json"), JSON.stringify({ inputs, tiles }));
  return { captureDir, outputDir: join(root, "tiles") };
}

async function colorAt(file: string, left: number, top: number): Promise<Color> {
  const { data } = await sharp(file)
    .extract({ left, top, width: 1, height: 1 })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { r: data[0]!, g: data[1]!, b: data[2]! };
}

function expectClose(actual: Color, expected: Color): void {
  for (const channel of ["r", "g", "b"] as const) {
    expect(Math.abs(actual[channel] - expected[channel])).toBeLessThanOrEqual(4);
  }
}

describe("writeBasemap", () => {
  it("puts north on top when it joins cells", async () => {
    const { captureDir, outputDir } = await capture(COLORS);
    const map = await writeBasemap(captureDir, "1.0", outputDir);

    expect(map).toEqual({
      mapId: "overworld",
      bounds: { minX: 0, minY: 0, maxX: 64, maxY: 64 },
      minZoom: 0,
      maxZoom: 1,
      cellSize: 32,
      tileSize: PIXELS,
      empty: [],
    });
    expectClose(await colorAt(join(outputDir, "1/0/1.webp"), 32, 32), BLUE);
    const joined = join(outputDir, "0/0/0.webp");
    expect(await sharp(joined).metadata()).toMatchObject({ width: PIXELS, height: PIXELS });
    expectClose(await colorAt(joined, 8, 8), BLUE);
    expectClose(await colorAt(joined, 56, 8), YELLOW);
    expectClose(await colorAt(joined, 8, 56), RED);
    expectClose(await colorAt(joined, 56, 56), GREEN);
  });

  it("names the tiles that have no file", async () => {
    const { captureDir, outputDir } = await capture({ ...COLORS, southEast: null });
    const map = await writeBasemap(captureDir, "1.0", outputDir);

    expect(map.empty).toEqual(["1/1/0"]);
    expect(existsSync(join(outputDir, "1/1/0.webp"))).toBe(false);
    expect(existsSync(join(outputDir, "0/0/0.webp"))).toBe(true);
  });

  it("keeps cells on both sides of zero in their own tiles", async () => {
    const { captureDir, outputDir } = await capture(COLORS, -1);
    const map = await writeBasemap(captureDir, "1.0", outputDir);

    expect(map.bounds).toEqual({ minX: -32, minY: -32, maxX: 32, maxY: 32 });
    // The cell -1/-1 is the north-eastern quarter of its parent.
    expectClose(await colorAt(join(outputDir, "0/-1/-1.webp"), 56, 8), RED);
    expectClose(await colorAt(join(outputDir, "0/0/0.webp"), 8, 56), YELLOW);
  });

  it("refuses a capture that lacks a cell of the grid", async () => {
    const { southWest, southEast, northWest } = COLORS;
    const { captureDir, outputDir } = await capture({ southWest, southEast, northWest });
    await expect(writeBasemap(captureDir, "1.0", outputDir)).rejects.toThrow("lacks cell 1/1");
  });

  it("refuses a capture of another game version", async () => {
    const { captureDir, outputDir } = await capture(COLORS);
    await expect(writeBasemap(captureDir, "1.1", outputDir)).rejects.toThrow("not 1.1");
  });

  it("refuses an image that changed after the capture", async () => {
    const { captureDir, outputDir } = await capture(COLORS);
    await writeFile(join(captureDir, "assets/southWest.png"), "changed");
    await expect(writeBasemap(captureDir, "1.0", outputDir)).rejects.toThrow("differs from");
  });
});
