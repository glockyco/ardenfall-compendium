import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp, { type OverlayOptions } from "sharp";

/** The images of one zoom level by `<x>/<y>`, and the range of tiles it has. */
export interface Level {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
  readonly images: ReadonlyMap<string, Buffer>;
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
