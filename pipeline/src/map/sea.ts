import { join } from "node:path";
import type { CapturedCell } from "./capture.ts";
import { type Edges, edgesOf, levelsOf } from "./light.ts";
import { differing, pixelsOf } from "./mask.ts";

// The water of the game is clear, so it shows the sea floor. Far from the coast nobody has painted that floor, and
// it changes its colour along straight lines between two cells. So the sea keeps its shallows and turns into one
// colour farther out.

/** So many metres from the land the sea starts to change, and from so many it has its one colour. */
const [COAST, OPEN] = [1, 12];
/** The light blue of the game's own map, which reads as water at first glance. */
const SEA = [124, 160, 194] as const;
/** Over the floor close to the coast, so that sand looks wet and dark ground around a rock doesn't look like dirt. */
const SHALLOWS = [136, 200, 200] as const;
/** How much of it. */
const OVER = 0.68;
/** Rocks and plants of up to so many square metres in the sea have no coast of their own. */
const ISLET = 120;

type Cell = Pick<CapturedCell, "x" | "y" | "file" | "dryFile">;
interface Grid<C extends Cell = Cell> {
  readonly folder: string;
  /** In metres. */
  readonly cellSize: number;
  readonly cells: readonly C[];
}
/** One value for each square metre, in rows from the south. */
interface Field {
  readonly west: number;
  readonly south: number;
  readonly width: number;
  readonly height: number;
  readonly values: Float32Array;
}

/** The pictures of the cells with an even light and an even sea. */
export async function* evened<C extends Cell>(
  grid: Grid<C>,
): AsyncGenerator<{ cell: C; pixels: Buffer; side: number }> {
  const { cellSize } = grid;
  const { land, edges } = await surveyed(grid);
  const coast = distances(land);
  const levels = levelsOf(edges);
  for (const cell of grid.cells) {
    const { wet, wetness, side } = await waterOf(grid, cell);
    const level = levels.get(cell)!;
    for (let at = 0; at < wet.length; at++)
      wet[at] = Math.min(255, Math.round(wet[at]! * level[at % 3]!));
    for (let row = 0; row < side; row++)
      for (let column = 0; column < side; column++) {
        const at = row * side + column;
        if (wetness[at] === 0) continue;
        const [x, z] = spotOf(cell, cellSize, side, row, column);
        const out = openness(sample(coast, x, z));
        const share = (wetness[at]! / 255) * (OVER + (1 - OVER) * out);
        for (let channel = 0; channel < 3; channel++) {
          const own = wet[at * 3 + channel]!;
          wet[at * 3 + channel] = Math.round(
            own + (SHALLOWS[channel]! + (SEA[channel]! - SHALLOWS[channel]!) * out - own) * share,
          );
        }
      }
    yield { cell, pixels: wet, side };
  }
}

/** In metres. The rows of a picture go from the north to the south. */
const spotOf = ({ x, y }: Cell, size: number, side: number, row: number, column: number) =>
  [(x + (column + 0.5) / side) * size, (y + 1 - (row + 0.5) / side) * size] as const;

/** From 0 at the coast to 1 on the open sea. */
function openness(metres: number): number {
  const share = Math.min(1, Math.max(0, (metres - COAST) / (OPEN - COAST)));
  return share * share * (3 - 2 * share);
}

/** Where there is land, as 1, or sea, as 0 and without its islets. And how each cell looks at its edges. */
async function surveyed<C extends Cell>(
  grid: Grid<C>,
): Promise<{ land: Field; edges: Map<C, Edges> }> {
  const edges = new Map<C, Edges>();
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
    const { wet, wetness: own, side } = await waterOf(grid, cell);
    edges.set(cell, edgesOf(wet, own, side, cellSize));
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
  return { land: { ...field, values }, edges };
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
  const [wet, dry] = await Promise.all([file, dryFile].map((name) => pixelsOf(join(folder, name))));
  return { wet: wet!.data, side: wet!.side, wetness: differing(wet!, dry!) };
}
