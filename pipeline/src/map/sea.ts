import { join } from "node:path";
import sharp from "sharp";
import type { CapturedCell } from "./capture.ts";

// The water of the game is clear, so it shows the sea floor. Far from the coast nobody has painted that floor, and
// it changes its colour along straight lines between two cells. So the sea keeps its shallows and turns into one
// colour farther out.

/** So many metres from the land the sea starts to change, and from so many it has its one colour. */
const [COAST, OPEN] = [2, 20];
/** The light blue of the game's own map, which reads as water at first glance. */
const SEA = [124, 160, 194] as const;
const SHALLOW = 0.5;
/** From this difference between the pictures with and without water on, a pixel is a bit wet, and from this, all wet. */
const WET = [6, 24] as const;
/** So many pixels around one count, as a floor in the colour of the water makes no difference. */
const AROUND = 4;
/** Rocks and plants of up to so many square metres in the sea have no coast of their own. */
const ISLET = 120;

type Cell = Pick<CapturedCell, "x" | "y" | "file" | "dryFile">;
interface Grid {
  readonly folder: string;
  /** In metres. */
  readonly cellSize: number;
  readonly cells: readonly Cell[];
}
/** One value for each square metre, in rows from the south. */
interface Field {
  readonly west: number;
  readonly south: number;
  readonly width: number;
  readonly height: number;
  readonly values: Float32Array;
}

/** The pictures of the cells with an even sea. */
export async function* evened(grid: Grid): AsyncGenerator<{ cell: Cell; picture: Buffer }> {
  const { cellSize } = grid;
  const coast = distances(await landOf(grid));
  for (const cell of grid.cells) {
    const { wet, wetness, side } = await waterOf(grid, cell);
    for (let row = 0; row < side; row++)
      for (let column = 0; column < side; column++) {
        const at = row * side + column;
        if (wetness[at] === 0) continue;
        const [x, z] = spotOf(cell, cellSize, side, row, column);
        const share = (wetness[at]! / 255) * cover(sample(coast, x, z));
        for (let channel = 0; channel < 3; channel++) {
          const own = wet[at * 3 + channel]!;
          wet[at * 3 + channel] = Math.round(own + (SEA[channel]! - own) * share);
        }
      }
    const raw = { width: side, height: side, channels: 3 } as const;
    yield { cell, picture: await sharp(wet, { raw }).png({ compressionLevel: 3 }).toBuffer() };
  }
}

/** In metres. The rows of a picture go from the north to the south. */
const spotOf = ({ x, y }: Cell, size: number, side: number, row: number, column: number) =>
  [(x + (column + 0.5) / side) * size, (y + 1 - (row + 0.5) / side) * size] as const;

/** How much of the sea's one colour lies over the floor. At the coast that is a little, so that the shallows look wet. */
function cover(metres: number): number {
  const share = Math.min(1, Math.max(0, (metres - COAST) / (OPEN - COAST)));
  return SHALLOW + (1 - SHALLOW) * share * share * (3 - 2 * share);
}

/** 1 where there is land and 0 for the sea, without its islets. */
async function landOf(grid: Grid): Promise<Field> {
  const { cells, cellSize } = grid;
  const [west, south] = [
    Math.min(...cells.map(({ x }) => x)),
    Math.min(...cells.map(({ y }) => y)),
  ];
  const [east, north] = [
    Math.max(...cells.map(({ x }) => x)),
    Math.max(...cells.map(({ y }) => y)),
  ];
  const [width, height] = [(east - west + 1) * cellSize, (north - south + 1) * cellSize];
  const field = { west: west * cellSize, south: south * cellSize, width, height };
  const wetness = new Float32Array(width * height).fill(1);
  for (const cell of cells) {
    const { wetness: own, side } = await waterOf(grid, cell);
    const step = side / cellSize;
    for (let up = 0; up < cellSize; up++)
      for (let right = 0; right < cellSize; right++) {
        let sum = 0;
        for (let row = 0; row < step; row++)
          for (let column = 0; column < step; column++)
            sum += own[((cellSize - 1 - up) * step + row) * side + right * step + column]!;
        const at = ((cell.y - south) * cellSize + up) * width + (cell.x - west) * cellSize + right;
        wetness[at] = sum / step / step / 255;
      }
  }
  const values = wetness.map((share) => (share < 0.5 ? 1 : 0));
  const seen = new Uint8Array(values.length);
  for (let first = 0; first < values.length; first++) {
    if (values[first] === 0 || seen[first]) continue;
    const part = [first];
    seen[first] = 1;
    for (const at of part) {
      const column = at % width;
      for (const to of [
        column > 0 ? at - 1 : -1,
        column < width - 1 ? at + 1 : -1,
        at - width,
        at + width,
      ]) {
        if (values[to] !== 1 || seen[to]) continue;
        seen[to] = 1;
        part.push(to);
      }
    }
    if (part.length <= ISLET) for (const at of part) values[at] = 0;
  }
  return { ...field, values };
}

/** How far each square metre lies from the land, in two passes over the neighbours. */
function distances({ values, ...field }: Field): Field {
  const { width, height } = field;
  const far = Float32Array.from(values, (land) => (land > 0 ? 0 : 1e6));
  const pass = (from: number, to: number, step: number) => {
    for (let row = from; row !== to; row += step)
      for (let along = 0; along < width; along++) {
        const column = step > 0 ? along : width - 1 - along;
        const at = row * width + column;
        const relax = (right: number, up: number) => {
          const [x, y] = [column + right, row + up];
          if (x < 0 || y < 0 || x >= width || y >= height) return;
          far[at] = Math.min(far[at]!, far[y * width + x]! + Math.hypot(right, up));
        };
        relax(-step, 0);
        relax(0, -step);
        relax(-1, -step);
        relax(1, -step);
      }
  };
  pass(0, height, 1);
  pass(height - 1, -1, -1);
  return { ...field, values: far };
}

/** Between the middles of the four nearest square metres. */
function sample({ west, south, width, height, values }: Field, x: number, z: number): number {
  const within = (value: number, most: number) => Math.min(most, Math.max(0, value));
  const [left, low] = [within(x - west - 0.5, width - 1), within(z - south - 0.5, height - 1)];
  const [column, row] = [
    Math.min(width - 2, Math.floor(left)),
    Math.min(height - 2, Math.floor(low)),
  ];
  const [right, up] = [left - column, low - row];
  const at = row * width + column;
  return (
    (values[at]! * (1 - right) + values[at + 1]! * right) * (1 - up) +
    (values[at + width]! * (1 - right) + values[at + width + 1]! * right) * up
  );
}

/** The picture of a cell and how much of each pixel is water, from 0 to 255. */
async function waterOf({ folder }: Grid, { file, dryFile }: Cell) {
  const read = (name: string) =>
    sharp(join(folder, name)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const [{ data: wet, info }, { data: dry }] = await Promise.all([read(file), read(dryFile)]);
  const side = info.width;
  const [least, most] = WET;
  const differs = new Uint8Array(side * side);
  for (let at = 0; at < differs.length; at++) {
    let far = 0;
    for (let channel = at * 3; channel < at * 3 + 3; channel++)
      far = Math.max(far, Math.abs(wet[channel]! - dry[channel]!));
    differs[at] = Math.round(255 * Math.min(1, Math.max(0, (far - least) / (most - least))));
  }
  // Closes the holes, and keeps the coast where it is.
  const wide = along(along(differs, side, 1, Math.max), side, side, Math.max);
  return { wet, side, wetness: along(along(wide, side, 1, Math.min), side, side, Math.min) };
}

/** The most or least of the values around each, `step` apart. The picture is a square. */
function along(
  values: Uint8Array,
  side: number,
  step: number,
  choose: (a: number, b: number) => number,
): Uint8Array {
  const found = new Uint8Array(values.length);
  const next = step === 1 ? side : 1;
  for (let line = 0; line < side; line++)
    for (let at = 0; at < side; at++) {
      let best = values[line * next + at * step]!;
      for (let to = Math.max(0, at - AROUND); to <= Math.min(side - 1, at + AROUND); to++)
        best = choose(best, values[line * next + to * step]!);
      found[line * next + at * step] = best;
    }
  return found;
}
