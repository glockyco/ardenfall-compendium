import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { type BuildIdentity, fingerprint } from "../snapshot/identity.ts";
import type { Shape } from "./playable.ts";
import type { PlacedPicture } from "./world.ts";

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
 * The pictures of a capture and the highest zoom they are sharp at. It refuses a capture of another build, one
 * whose files have changed, and one that lacks a cell of the shape.
 */
export async function capturedPictures(
  folder: string,
  build: BuildIdentity,
  shape: Shape,
): Promise<{ pictures: PlacedPicture[]; maxZoom: number }> {
  const capture = await readCapture(folder);
  if (capture === null) throw new Error(`${folder} holds no ${MAP_RECORD}.`);
  if (fingerprint(capture.build) !== fingerprint(build))
    throw new Error(`The map in ${folder} shows another build of the game than the export.`);
  const { cellSize, cells } = capture;
  const drawn = new Set([...cells.map(({ x, y }) => `${x}.${y}`), ...capture.empty]);
  const missing = [...cellsOf(shape, cellSize)].filter((cell) => !drawn.has(cell));
  if (missing.length > 0) throw new Error(`The map in ${folder} lacks ${missing.join(", ")}.`);
  const pictures: PlacedPicture[] = [];
  for (const { x, y, file, sha256 } of cells) {
    const path = join(folder, file);
    const hash = createHash("sha256").update(await readFile(path)).digest("hex"); // prettier-ignore
    if (hash !== sha256) throw new Error(`${path} differs from the picture that was drawn.`);
    pictures.push({
      file: path,
      minX: x * cellSize,
      minZ: y * cellSize,
      maxX: (x + 1) * cellSize,
      maxZ: (y + 1) * cellSize,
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
