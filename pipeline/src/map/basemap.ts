import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp, { type OverlayOptions } from "sharp";

/** The part of the record that `map.capture` writes and the tiles depend on. */
interface CaptureRecord {
  inputs: {
    mapId: string;
    gameVersion: string;
    gridOffsetX: number;
    gridOffsetY: number;
    gridSizeX: number;
    gridSizeY: number;
    cellSize: number;
    pixelsPerCell: number;
    pixelsPerUnit: number;
  };
  tiles: { cellX: number; cellY: number; hash: string; path: string; empty: boolean }[];
}

export interface Basemap {
  readonly mapId: string;
  /** In game units, with both maxima outside the map. */
  readonly bounds: { minX: number; minY: number; maxX: number; maxY: number };
  /** A tile at `maxZoom` covers one cell, and each lower zoom doubles the side it covers. */
  readonly minZoom: number;
  readonly maxZoom: number;
  readonly cellSize: number;
  /** In pixels. */
  readonly tileSize: number;
  /** The tiles without a file, because nothing was drawn there, as `<zoom>/<x>/<y>`. */
  readonly empty: readonly string[];
}

/** The images of one zoom level by `<x>/<y>`, and the range of tiles it has. */
export interface Level {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
  readonly images: ReadonlyMap<string, Buffer>;
}

/**
 * Turns the folder of one map capture into tiles at `<outputDir>/<zoom>/<x>/<y>.webp`. It refuses a
 * capture of another game version or one that lacks a cell of the map's grid.
 */
export async function writeBasemap(
  captureDir: string,
  gameVersion: string,
  outputDir: string,
): Promise<Basemap> {
  const { inputs, tiles } = await readRecord(captureDir);
  if (inputs.gameVersion !== gameVersion) {
    throw new Error(
      `The capture in ${captureDir} shows game version ${inputs.gameVersion}, not ${gameVersion}.`,
    );
  }

  const { gridOffsetX: minX, gridOffsetY: minY, cellSize, pixelsPerCell: tileSize } = inputs;
  const maxX = minX + inputs.gridSizeX - 1;
  const maxY = minY + inputs.gridSizeY - 1;
  // deck.gl's zoom is the power of two of the pixels per unit.
  const maxZoom = Math.ceil(Math.log2(inputs.pixelsPerUnit));
  const minZoom = maxZoom - Math.ceil(Math.log2(Math.max(inputs.gridSizeX, inputs.gridSizeY)));

  let level: Level = { minX, minY, maxX, maxY, images: await readCells(captureDir, tiles) };
  const captured = new Set(tiles.map((tile) => `${tile.cellX}/${tile.cellY}`));
  for (const cell of positions(level)) {
    if (!captured.has(cell)) throw new Error(`The capture in ${captureDir} lacks cell ${cell}.`);
  }

  const empty: string[] = [];
  for (let zoom = maxZoom; ; zoom--) {
    empty.push(
      ...(await writeLevel(level, join(outputDir, String(zoom)))).map((p) => `${zoom}/${p}`),
    );
    if (zoom === minZoom) break;
    level = await halve(level, tileSize);
  }

  return {
    mapId: inputs.mapId,
    bounds: {
      minX: minX * cellSize,
      minY: minY * cellSize,
      maxX: (maxX + 1) * cellSize,
      maxY: (maxY + 1) * cellSize,
    },
    minZoom,
    maxZoom,
    cellSize,
    tileSize,
    empty,
  };
}

async function readRecord(captureDir: string): Promise<CaptureRecord> {
  const names = (await readdir(captureDir)).filter((name) => /^map-capture-.+\.json$/.test(name));
  const [name] = names;
  if (name === undefined || names.length > 1) {
    throw new Error(`${captureDir} holds ${names.length} capture records instead of one.`);
  }
  return JSON.parse(await readFile(join(captureDir, name), "utf8")) as CaptureRecord;
}

async function readCells(
  captureDir: string,
  tiles: CaptureRecord["tiles"],
): Promise<Map<string, Buffer>> {
  const images = new Map<string, Buffer>();
  for (const tile of tiles) {
    if (tile.empty) continue;
    const png = await readFile(join(captureDir, tile.path));
    if (createHash("sha256").update(png).digest("hex") !== tile.hash) {
      throw new Error(`${tile.path} in ${captureDir} differs from the image that was captured.`);
    }
    images.set(`${tile.cellX}/${tile.cellY}`, png);
  }
  return images;
}

function* positions(level: Level): Generator<string> {
  for (let y = level.minY; y <= level.maxY; y++) {
    for (let x = level.minX; x <= level.maxX; x++) yield `${x}/${y}`;
  }
}

/** Writes the images of a level and returns the positions that have none. */
export async function writeLevel(level: Level, folder: string): Promise<string[]> {
  for (let x = level.minX; x <= level.maxX; x++) {
    await mkdir(join(folder, String(x)), { recursive: true });
  }
  const empty: string[] = [];
  for (const position of positions(level)) {
    const image = level.images.get(position);
    if (image === undefined) empty.push(position);
    else {
      const webp = await sharp(image).webp({ quality: 82 }).toBuffer();
      await writeFile(join(folder, `${position}.webp`), webp);
    }
  }
  return empty;
}

/** Joins each two by two tiles into one. */
export async function halve(level: Level, tileSize: number): Promise<Level> {
  const images = new Map<string, Buffer>();
  const parents = {
    minX: Math.floor(level.minX / 2),
    minY: Math.floor(level.minY / 2),
    maxX: Math.floor(level.maxX / 2),
    maxY: Math.floor(level.maxY / 2),
    images,
  };
  for (let y = parents.minY; y <= parents.maxY; y++) {
    for (let x = parents.minX; x <= parents.maxX; x++) {
      const children: OverlayOptions[] = [];
      for (const childY of [0, 1]) {
        for (const childX of [0, 1]) {
          const input = level.images.get(`${x * 2 + childX}/${y * 2 + childY}`);
          if (input === undefined) continue;
          children.push({
            input,
            left: childX * tileSize,
            // Tile y grows to the north and image rows grow to the south, so the northern child goes on top.
            top: (1 - childY) * tileSize,
          });
        }
      }
      if (children.length > 0) images.set(`${x}/${y}`, await join2x2(children, tileSize));
    }
  }
  return parents;
}

async function join2x2(children: OverlayOptions[], tileSize: number): Promise<Buffer> {
  const side = tileSize * 2;
  // One sharp pipeline resizes before it composites, so the joined image needs a second one.
  const joined = await sharp({
    create: { width: side, height: side, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite(children)
    .raw()
    .toBuffer();
  return sharp(joined, { raw: { width: side, height: side, channels: 4 } })
    .resize(tileSize, tileSize)
    .png()
    .toBuffer();
}
