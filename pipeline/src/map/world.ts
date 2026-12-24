import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp, { type OverlayOptions } from "sharp";
import type { MapPicture } from "../../../contract/generated/snapshot.ts";
import { halve, type Level, writeLevel } from "./basemap.ts";
import type { Rectangle, Shape } from "./playable.ts";

/** Four pixels for each metre, the next power of two above the size of the game's own picture. */
const MAX_ZOOM = 2;
const MIN_ZOOM = -2;
const SCALE = 2 ** MAX_ZOOM;
const TILE = 512;
/** The side of a tile at the highest zoom, in metres. */
const SIDE = TILE / SCALE;

/** What the site has to know to show the tiles. */
export interface WorldMap {
  /** A tile at a zoom covers `tileSize / 2 ** zoom` metres, and its numbers count from the origin. */
  readonly minZoom: number;
  readonly maxZoom: number;
  readonly tileSize: number;
  /** The rectangle around everything that is drawn, in metres. */
  readonly west: number;
  readonly east: number;
  readonly south: number;
  readonly north: number;
  /** The tiles that exist, as `<zoom>/<x>/<y>`. */
  readonly tiles: readonly string[];
}

/**
 * Cuts the picture of a map to a shape and writes it as tiles at `<output>/<zoom>/<x>/<y>.webp`, with what the
 * site needs beside them in `<output>.json`. A pixel outside the shape keeps no colour.
 */
export async function writeWorldMap(
  pictures: readonly MapPicture[],
  images: string,
  shape: Shape,
  output: string,
): Promise<WorldMap> {
  if (pictures.length === 0) throw new Error("The export holds no picture of the world map.");
  const drawn = extentOf(shape);
  const minX = Math.floor(drawn.west / SIDE);
  const minY = Math.floor(drawn.south / SIDE);
  const maxX = Math.ceil(drawn.east / SIDE) - 1;
  const maxY = Math.ceil(drawn.north / SIDE) - 1;

  // Row by row, because the whole picture would take a gigabyte.
  const cut = new Map<string, Buffer>();
  for (let y = minY; y <= maxY; y++) {
    const row = {
      west: minX * SIDE,
      south: y * SIDE,
      width: (maxX + 1 - minX) * SIDE,
      height: SIDE,
    };
    const width = row.width * SCALE;
    const raw = { width, height: TILE, channels: 4 } as const;
    const strip = sharp(await cutStrip(pictures, images, shape, row), { raw });
    for (let x = minX; x <= maxX; x++) {
      const tile = strip
        .clone()
        .extract({ left: (x - minX) * TILE, top: 0, width: TILE, height: TILE });
      const { channels } = await tile.clone().stats();
      if ((channels[3]?.max ?? 0) > 0) cut.set(`${x}/${y}`, await tile.png().toBuffer());
    }
  }

  // An area that shrank must not leave tiles behind.
  await rm(output, { recursive: true, force: true });
  await mkdir(output, { recursive: true });
  const tiles: string[] = [];
  let level: Level = { minX, minY, maxX, maxY, images: cut };
  for (let zoom = MAX_ZOOM; ; zoom--) {
    await writeLevel(level, join(output, `${zoom}`));
    tiles.push(...[...level.images.keys()].map((position) => `${zoom}/${position}`));
    if (zoom === MIN_ZOOM) break;
    level = await halve(level, TILE);
  }
  const world = { minZoom: MIN_ZOOM, maxZoom: MAX_ZOOM, tileSize: TILE, ...drawn, tiles };
  await writeFile(`${output}.json`, `${JSON.stringify(world, null, 2)}\n`);
  return world;
}

/** A rectangle of the picture with the visibility of the shape, four bytes for each pixel. */
async function cutStrip(
  pictures: readonly MapPicture[],
  images: string,
  shape: Shape,
  strip: Rectangle,
): Promise<Buffer> {
  const [width, height] = [strip.width * SCALE, strip.height * SCALE];
  const placed: OverlayOptions[] = [];
  for (const { imageSha256, minX, minZ, maxX, maxZ } of pictures) {
    // Neighbours round the edge between them alike, so they leave no gap.
    const left = Math.round((minX - strip.west) * SCALE);
    const right = Math.round((maxX - strip.west) * SCALE);
    const top = Math.round((strip.south + strip.height - maxZ) * SCALE);
    const bottom = Math.round((strip.south + strip.height - minZ) * SCALE);
    const [fromX, toX] = [Math.max(0, left), Math.min(width, right)];
    const [fromY, toY] = [Math.max(0, top), Math.min(height, bottom)];
    if (fromX >= toX || fromY >= toY) continue;
    const input = await sharp(join(images, `${imageSha256}.png`))
      .removeAlpha()
      .resize(right - left, bottom - top, { fit: "fill" })
      .extract({
        left: fromX - left,
        top: fromY - top,
        width: toX - fromX,
        height: toY - fromY,
      })
      .png()
      .toBuffer();
    placed.push({ input, left: fromX, top: fromY });
  }
  const colours = await sharp({ create: { width, height, channels: 3, background: "#000" } })
    .composite(placed)
    .removeAlpha()
    .raw()
    .toBuffer();
  const pixels = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    const north = strip.south + strip.height - (y + 0.5) / SCALE;
    for (let x = 0; x < width; x++) {
      const visible = visibleAt(shape, strip.west + (x + 0.5) / SCALE, north);
      if (visible === 0) continue;
      const at = y * width + x;
      colours.copy(pixels, at * 4, at * 3, at * 3 + 3);
      pixels[at * 4 + 3] = visible;
    }
  }
  return pixels;
}

/** Between the middles of the four nearest square metres. */
function visibleAt({ west, south, width, height, alpha }: Shape, x: number, z: number): number {
  const [left, low] = [x - west - 0.5, z - south - 0.5];
  const [column, row] = [Math.floor(left), Math.floor(low)];
  const [right, up] = [left - column, low - row];
  const at = (dx: number, dy: number): number => {
    const [i, j] = [column + dx, row + dy];
    return i < 0 || j < 0 || i >= width || j >= height ? 0 : (alpha[j * width + i] ?? 0);
  };
  return Math.round(
    (at(0, 0) * (1 - right) + at(1, 0) * right) * (1 - up) +
      (at(0, 1) * (1 - right) + at(1, 1) * right) * up,
  );
}

/** The rectangle around what a shape shows, in metres. */
function extentOf({ west, south, width, alpha }: Shape) {
  let [left, right, low, high] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const [at, visible] of alpha.entries()) {
    if (visible === 0) continue;
    const [x, y] = [at % width, Math.floor(at / width)];
    left = Math.min(left, x);
    right = Math.max(right, x + 1);
    low = Math.min(low, y);
    high = Math.max(high, y + 1);
  }
  if (left > right) throw new Error("No ground of the map is playable.");
  return { west: west + left, east: west + right, south: south + low, north: south + high };
}
