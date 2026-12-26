import { join } from "node:path";
import sharp from "sharp";
import type { CapturedCell } from "./capture.ts";

// The water of the game is clear, so it shows the sea floor. A cell with a scene has a painted floor and one without
// has the flat ground of the distant terrain, so the sea changes its colour along the line between them.

/** Within so many metres of a cell without a scene, the sea turns into its one colour. */
const REACH = 60;
/** From this difference between the pictures with and without water on, a pixel is a bit wet, and from this, all wet. */
const WET = [6, 24] as const;
/** So many pixels around one count, as a floor in the colour of the water makes no difference. */
const AROUND = 4;

type Cell = Pick<CapturedCell, "x" | "y" | "ground" | "file" | "dryFile">;
type Colour = readonly [red: number, green: number, blue: number];
interface Grid {
  readonly folder: string;
  /** In metres. */
  readonly cellSize: number;
  readonly pixelsPerMetre: number;
  readonly cells: readonly Cell[];
}

const nameOf = ({ x, y }: Pick<Cell, "x" | "y">): string => `${x}.${y}`;

/** The pictures of the cells, in which the sea has one colour wherever the game has no painted floor. */
export async function* evened(grid: Grid): AsyncGenerator<{ cell: Cell; picture: Buffer }> {
  const drawn = new Map(grid.cells.map((cell) => [nameOf(cell), cell]));
  /** The sides on which the sea floor isn't painted. A corner counts as well. */
  const bareOf = ({ x, y }: Cell) =>
    [-1, 0, 1].flatMap((right) =>
      [-1, 0, 1]
        .filter((up) => drawn.get(nameOf({ x: x + right, y: y + up }))?.ground !== "authored")
        .map((up) => [right, up] as const),
    );
  const sea = await seaOf(grid, (cell) => cell.ground === "authored" && bareOf(cell).length > 0);
  for (const cell of grid.cells) {
    const bare = bareOf(cell);
    const { wet, wetness, side } = await waterOf(grid, cell);
    if (sea !== null && bare.length > 0)
      for (let row = 0; row < side; row++)
        for (let column = 0; column < side; column++) {
          const at = row * side + column;
          if (wetness[at] === 0) continue;
          // Rows go from the north to the south.
          const [east, north] = [(column + 0.5) / side, 1 - (row + 0.5) / side].map((share) => share * grid.cellSize); // prettier-ignore
          const share = wetness[at]! * nearness(bare, east!, north!, grid.cellSize);
          for (const [channel, value] of sea.entries())
            wet[at * 3 + channel] = Math.round(wet[at * 3 + channel]! * (1 - share) + value * share); // prettier-ignore
        }
    const raw = { width: side, height: side, channels: 3 } as const;
    yield { cell, picture: await sharp(wet, { raw }).png({ compressionLevel: 3 }).toBuffer() };
  }
}

/** From 0 for a spot far from the bare sides to 1 for one at them. */
function nearness(
  bare: readonly (readonly [right: number, up: number])[],
  east: number,
  north: number,
  size: number,
): number {
  let least = Infinity;
  for (const [right, up] of bare) {
    const across = right === 0 ? 0 : right < 0 ? east : size - east;
    const along = up === 0 ? 0 : up < 0 ? north : size - north;
    least = Math.min(least, Math.hypot(across, along));
  }
  const share = Math.max(0, 1 - least / REACH);
  return share * share * (3 - 2 * share);
}

/** The usual colour of the painted sea in the cells that lie at its end. Null without any water there. */
async function seaOf(grid: Grid, isEnd: (cell: Cell) => boolean): Promise<Colour | null> {
  const counts = [0, 1, 2].map(() => new Uint32Array(256));
  let found = 0;
  for (const cell of grid.cells.filter(isEnd)) {
    const { wet, wetness } = await waterOf(grid, cell);
    for (const [at, share] of wetness.entries()) {
      if (share < 1) continue;
      found++;
      for (const [channel, count] of counts.entries()) count[wet[at * 3 + channel]!]!++;
    }
  }
  if (found === 0) return null;
  const middle = (count: Uint32Array) => {
    let sum = 0;
    return count.findIndex((some) => (sum += some) >= found / 2);
  };
  return counts.map(middle) as unknown as Colour;
}

/** The picture of a cell and how much of each pixel is water, from 0 to 1. */
async function waterOf({ folder }: Grid, { file, dryFile }: Cell) {
  const read = (name: string) =>
    sharp(join(folder, name)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const [{ data: wet, info }, { data: dry }] = await Promise.all([read(file), read(dryFile)]);
  const side = info.width;
  const [least, most] = WET;
  const differs = Uint8Array.from({ length: side * info.height }, (_, at) => {
    const far = Math.max(
      ...[0, 1, 2].map((channel) => Math.abs(wet[at * 3 + channel]! - dry[at * 3 + channel]!)),
    );
    return Math.round(255 * Math.min(1, Math.max(0, (far - least) / (most - least))));
  });
  // Closes the holes, and keeps the coast where it is.
  const wide = along(along(differs, side, 1, Math.max), side, side, Math.max);
  const closed = along(along(wide, side, 1, Math.min), side, side, Math.min);
  return { wet, side, wetness: Float32Array.from(closed, (value) => value / 255) };
}

/** The most or least of the values around each, `step` apart. The picture is a square. */
function along(
  values: Uint8Array,
  side: number,
  step: number,
  choose: (a: number, b: number) => number,
): Uint8Array {
  const found = new Uint8Array(values.length);
  const lines = step === 1 ? side : 1;
  for (let line = 0; line < side; line++)
    for (let at = 0; at < side; at++) {
      let best = values[line * lines + at * step]!;
      for (let to = Math.max(0, at - AROUND); to <= Math.min(side - 1, at + AROUND); to++)
        best = choose(best, values[line * lines + to * step]!);
      found[line * lines + at * step] = best;
    }
  return found;
}
