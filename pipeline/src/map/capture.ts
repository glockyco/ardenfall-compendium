import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { type BuildIdentity, fingerprint } from "../snapshot/identity.ts";
import type { Shape } from "./playable.ts";
import { pixelsOf } from "./mask.ts";
import { hint, lay } from "./overhead.ts";
import { evened } from "./sea.ts";
import type { PlacedPicture } from "./world.ts";

interface OtherPicture {
  readonly file: string;
  readonly sha256: string;
}

/** One cell of the grid as `map.capture` drew it. */
export interface CapturedCell {
  readonly x: number;
  readonly y: number;
  /** A distant cell has no scene of its own and can be a single flat colour. */
  readonly ground: "authored" | "distant";
  /** Below the folder of the capture. */
  readonly file: string;
  readonly sha256: string;
  /** The same picture without water. */
  readonly dryFile: string;
  readonly drySha256: string;
  /** The same with the landmarks that hang above the ground, such as great roots. Null when the plan names none. */
  readonly landmarks: OtherPicture | null;
  /** The same with the trees, which the others leave out. */
  readonly trees: OtherPicture | null;
}

/** Pictures of a map from above, one for each cell of its grid. It lies beside them. */
export interface MapCapture {
  readonly build: BuildIdentity;
  /** The id of the map, such as `overworld`. */
  readonly map: string;
  /** The side of a cell in metres. The cell 0.0 begins at the origin. */
  readonly cellSize: number;
  readonly pixelsPerMetre: number;
  /** The settings that all pictures share, for a run that goes on later. */
  readonly look: unknown;
  readonly cells: readonly CapturedCell[];
  /** The cells of the grid that show nothing at all, as `<x>.<y>`. */
  readonly empty: readonly string[];
}

export const MAP_RECORD = "map.json";

/** The record of a capture, or null when the folder has none yet. */
export async function readCapture(folder: string): Promise<MapCapture | null> {
  let text: string;
  try {
    text = await readFile(join(folder, MAP_RECORD), "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
  return JSON.parse(text) as MapCapture;
}

/**
 * Writes the pictures of a capture with an even sea into a folder, and says the highest zoom they are sharp at. It refuses a capture of another build, one
 * whose files have changed, and one that lacks a cell of the shape.
 */
export async function capturedPictures(
  folder: string,
  build: BuildIdentity,
  shape: Shape,
  output: string,
): Promise<{ pictures: PlacedPicture[]; maxZoom: number }> {
  const capture = await readCapture(folder);
  if (capture === null) throw new Error(`${folder} holds no ${MAP_RECORD}.`);
  if (fingerprint(capture.build) !== fingerprint(build))
    throw new Error(`The map in ${folder} shows another build of the game than the export.`);
  const { cellSize, cells } = capture;
  const drawn = new Set([...cells.map(({ x, y }) => `${x}.${y}`), ...capture.empty]);
  const missing = [...cellsOf(shape, cellSize)].filter((cell) => !drawn.has(cell));
  if (missing.length > 0) throw new Error(`The map in ${folder} lacks ${missing.join(", ")}.`);
  for (const { file, sha256, dryFile, drySha256, landmarks, trees } of cells)
    for (const [name, wanted] of [
      [file, sha256],
      [dryFile, drySha256],
      ...[landmarks, trees].flatMap((other) =>
        other ? [[other.file, other.sha256] as const] : [],
      ),
    ] as const) {
      const hash = createHash("sha256")
        .update(await readFile(join(folder, name)))
        .digest("hex");
      if (hash !== wanted) throw new Error(`${name} differs from the picture that was drawn.`);
    }
  const pictures: PlacedPicture[] = [];
  for await (const { cell, pixels, side } of evened({ ...capture, folder })) {
    const file = join(output, `${cell.x}.${cell.y}.png`);
    const plain = await pixelsOf(join(folder, cell.file));
    if (cell.trees) lay(pixels, plain, await pixelsOf(join(folder, cell.trees.file)));
    if (cell.landmarks) hint(pixels, plain, await pixelsOf(join(folder, cell.landmarks.file)));
    const raw = { width: side, height: side, channels: 3 } as const;
    await writeFile(file, await sharp(pixels, { raw }).png({ compressionLevel: 3 }).toBuffer());
    pictures.push({
      file,
      minX: cell.x * cellSize,
      minZ: cell.y * cellSize,
      maxX: (cell.x + 1) * cellSize,
      maxZ: (cell.y + 1) * cellSize,
    });
  }
  return { pictures, maxZoom: Math.floor(Math.log2(capture.pixelsPerMetre)) };
}

/** The cells of the grid in which the shape shows something. */
function cellsOf({ west, south, width, alpha }: Shape, cellSize: number): Set<string> {
  const cells = new Set<string>();
  for (const [at, visible] of alpha.entries()) {
    if (visible === 0) continue;
    const x = Math.floor((west + (at % width)) / cellSize);
    const y = Math.floor((south + Math.floor(at / width)) / cellSize);
    cells.add(`${x}.${y}`);
  }
  return cells;
}
