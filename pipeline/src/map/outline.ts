import { contours } from "d3-contour";
import { CELLS, type Grid, type Layer, LEDGE, NONE } from "./layers.ts";

// Turns the cells of a layer into shapes that stay sharp at every zoom.

/** The mesh ends this far before a wall, in metres, so the ground goes on for as much. */
const TO_WALL = 0.3;
/** Holes and pieces of ground that are smaller say nothing on a map, in square metres. */
const SPECK = 1;
/** So much of the way a corner may lose when its line gets fewer points, in metres. */
const FINE = 0.05;

/** How far the shadow below a ledge reaches, in cells. */
const FOOT = 2;
/** A shorter wall below other ground tells nobody where the ground goes on, in metres. */
const HINT = 2;
/** Stripes over ground to which no way is known, in metres from one to the next. */
const STRIPE = 1.6;

/** Points of a line in turn, x and z, in centimetres from the south-west corner of the drawing. */
export type Line = readonly number[];
/** An outline and its holes. */
export type Polygon = readonly Line[];

/** What a layer looks like, from the ground up. */
export interface Outline {
  /** All of its ground. */
  readonly ground: readonly Polygon[];
  /** The parts of the ground from a height to the next one. */
  readonly steps: readonly { readonly from: number; readonly polygons: readonly Polygon[] }[];
  /** The low side of ledges. */
  readonly feet: readonly Polygon[];
  /** Ground to which no way is known, and the stripes over it. */
  readonly unsure: readonly Polygon[];
  readonly stripes: readonly Line[];
  /** Where the ground ends, at a wall or a drop. */
  readonly rims: readonly Line[];
  /** The same below the ground of a higher layer. */
  readonly hidden: readonly Line[];
}

/** Draws the layer with a number. The others tell where its ground goes on. */
export function outlineOf(
  layers: readonly Layer[],
  number: number,
  grid: Grid,
  step: number,
): Outline {
  const { width, height } = grid;
  const layer = layers[number]!;
  const mask = Uint8Array.from(layer.heights, (y) => (y === NONE ? 0 : 1));
  despeckle(mask, grid);
  const heights = spread(layer.heights, mask, grid);
  const far = smooth(distances(mask, grid), grid).map((metres) => metres + TO_WALL);
  const draw = contours().size([width, height]).smooth(true);
  type Loop = [x: number, y: number][];
  const loopsOf = (values: Float32Array): Loop[][] =>
    draw.contour(values as unknown as number[], 0).coordinates as Loop[][];
  const lineOf = (loop: Loop): Line =>
    thin(loop).flatMap(([x, y]) => [
      Math.round((x / CELLS) * 100),
      Math.round(((height - y) / CELLS) * 100),
    ]);
  const polygonsOf = (loops: Loop[][]): Polygon[] =>
    loops
      .map((polygon) => polygon.map(lineOf).filter((line) => line.length >= 8))
      .filter((polygon) => polygon.length > 0);
  const within = (is: (at: number) => boolean) => {
    const own = Uint8Array.from(mask, (_, at) => (is(at) ? 1 : 0));
    if (!own.includes(1)) return [];
    const inner = smooth(distances(own, grid), grid);
    return polygonsOf(loopsOf(far.map((metres, at) => Math.min(metres, inner[at]!))));
  };

  let [low, high] = [Infinity, -Infinity];
  for (const y of layer.heights)
    if (y !== NONE) [low, high] = [Math.min(low, y), Math.max(high, y)];
  const steps: Outline["steps"][number][] = [];
  for (let from = Math.floor(low / step) * step; from <= high; from += step) {
    // Each part reaches a bit below the next one, so that no gap shows between them.
    const values = far.map((metres, at) =>
      Math.min(metres, heights[at]! - from, from + 1.3 * step - heights[at]!),
    );
    const polygons = polygonsOf(loopsOf(values));
    if (polygons.length > 0) steps.push({ from, polygons });
  }

  const loops = loopsOf(far);
  const rims: Line[] = [];
  const hidden: Line[] = [];
  /** What the edge of the ground is at a point: a wall, a wall below other ground or no wall at all. */
  const kindAt = ([x, y]: [number, number]): Line[] | null => {
    const at = Math.min(height - 1, Math.floor(y)) * width + Math.min(width - 1, Math.floor(x));
    const own = heights[at]!;
    for (let row = -3; row <= 3; row++)
      for (let column = -3; column <= 3; column++) {
        const near = at + row * width + column;
        if (layer.heights[near] !== NONE) continue;
        if (layers.some((other) => Math.abs(other.heights[near]! - own) <= LEDGE)) return null;
      }
    return layers.slice(0, number).some((other) => other.heights[at] !== NONE) ? hidden : rims;
  };
  for (const loop of loops.flat()) {
    const kinds = loop.map(kindAt);
    let run: Loop = [];
    for (const [at, point] of loop.entries()) {
      const kind = kinds[at]!;
      if (kind !== null) run.push(point);
      if (run.length > 1 && (kind !== kinds[at + 1] || at === loop.length - 1)) {
        // A line goes on to where the next one starts.
        if (kinds[at + 1]) run.push(loop[at + 1]!);
        if (kind !== hidden || lengthOf(run) >= HINT * CELLS) (kind ?? rims).push(lineOf(run));
      }
      if (kind !== kinds[at + 1]) run = [];
    }
  }

  const isFoot = (at: number): boolean => {
    if (!mask[at]) return false;
    for (let row = -FOOT; row <= FOOT; row++)
      for (let column = -FOOT; column <= FOOT; column++)
        if (heights[at + row * width + column]! > heights[at]! + LEDGE) return true;
    return false;
  };
  const isUnsure = (at: number) => mask[at] === 1 && layer.isDoubtful[at] === 1;
  const stripes: Line[] = [];
  const gap = Math.round(STRIPE * CELLS);
  for (let across = 0; across < width + height; across += gap) {
    let start: number | undefined;
    for (let row = Math.max(0, across - width + 1); row <= Math.min(height, across + 1); row++) {
      const column = across - row;
      const is = row < height && column >= 0 && isUnsure(row * width + column);
      if (is) start ??= row;
      else if (start !== undefined) {
        stripes.push([across - start, height - start, across - row, height - row].map((cell) => (cell * 100) / CELLS)); // prettier-ignore
        start = undefined;
      }
    }
  }
  return {
    ground: polygonsOf(loops),
    steps,
    feet: within(isFoot),
    unsure: within(isUnsure),
    stripes,
    rims,
    hidden,
  };
}

const lengthOf = (line: readonly (readonly [number, number])[]): number =>
  line
    .slice(1)
    .reduce((sum, [x, y], at) => sum + Math.hypot(x - line[at]![0], y - line[at]![1]), 0);

/** Fills holes that are too small and removes such pieces of ground. */
function despeckle(mask: Uint8Array, { width }: Grid): void {
  const seen = new Uint8Array(mask.length);
  for (let from = 0; from < mask.length; from++) {
    if (seen[from]) continue;
    const kind = mask[from]!;
    const patch = [from];
    seen[from] = 1;
    for (let next = 0; next < patch.length; next++)
      for (const step of [-1, 1, -width, width]) {
        const to = patch[next]! + step;
        if (seen[to] !== 0 || mask[to] !== kind) continue;
        seen[to] = 1;
        patch.push(to);
      }
    if (patch.length < SPECK * CELLS ** 2) for (const at of patch) mask[at] = 1 - kind;
  }
}

/** The height of the nearest ground for every cell, up to what the outline can reach. */
function spread(heights: Float32Array, mask: Uint8Array, { width }: Grid): Float32Array {
  const all = heights.map((y, at) => (mask[at] ? y : NONE));
  let edge = [...all.keys()].filter((at) => all[at] !== NONE);
  for (let reach = 0; reach < 12 && edge.length > 0; reach++) {
    const next: number[] = [];
    for (const from of edge)
      for (const step of [-1, 1, -width, width]) {
        const to = from + step;
        if (all[to] !== NONE) continue;
        all[to] = all[from]!;
        next.push(to);
      }
    edge = next;
  }
  return all.map((y) => (y === NONE ? -1e6 : y));
}

/** How far each cell lies inside the ground, in metres, and below zero how far outside. */
function distances(mask: Uint8Array, grid: Grid): Float32Array {
  const inside = squares(mask, 0, grid);
  const outside = squares(mask, 1, grid);
  return Float32Array.from(mask, (is, at) =>
    is ? (Math.sqrt(inside[at]!) - 0.5) / CELLS : -(Math.sqrt(outside[at]!) - 0.5) / CELLS,
  );
}
/** The squared distance of each cell to the nearest one of a kind (Felzenszwalb and Huttenlocher). */
function squares(mask: Uint8Array, kind: number, { width, height }: Grid): Float64Array {
  const field = Float64Array.from(mask, (is) => (is === kind ? 0 : 1e12));
  const pass = (start: number, step: number, count: number): void => {
    const values = Array.from({ length: count }, (_, at) => field[start + at * step]!);
    const lows = new Int32Array(count);
    const bounds = new Float64Array(count + 1);
    let last = 0;
    [bounds[0], bounds[1]] = [-Infinity, Infinity];
    const meet = (a: number, b: number) =>
      (values[b]! + b * b - values[a]! - a * a) / (2 * b - 2 * a);
    for (let at = 1; at < count; at++) {
      let cut = meet(lows[last]!, at);
      while (cut <= bounds[last]!) cut = meet(lows[--last]!, at);
      lows[++last] = at;
      [bounds[last], bounds[last + 1]] = [cut, Infinity];
    }
    for (let at = 0, low = 0; at < count; at++) {
      while (bounds[low + 1]! < at) low++;
      field[start + at * step] = (at - lows[low]!) ** 2 + values[lows[low]!]!;
    }
  };
  for (let column = 0; column < width; column++) pass(column, width, height);
  for (let row = 0; row < height; row++) pass(row * width, 1, width);
  return field;
}
/** Rounds the corners that come from the cells. */
function smooth(field: Float32Array, { width, height }: Grid): Float32Array {
  let now = field;
  for (const step of [1, width, 1, width]) {
    const last = now;
    now = now.map((value, at) => {
      const [before, after] = [last[at - step] ?? value, last[at + step] ?? value];
      return (before + 2 * value + after) / 4;
    });
  }
  return now.length === width * height ? now : field;
}

/** Leaves out the points of a line that it hardly needs (Douglas and Peucker). */
function thin(ring: [number, number][]): [number, number][] {
  const keep = new Uint8Array(ring.length);
  keep[0] = keep[ring.length - 1] = 1;
  const parts: [number, number][] = [];
  // The ends of a ring are one point, so it starts from two halves.
  const half = ring.length >> 1;
  keep[half] = 1;
  parts.push([0, half], [half, ring.length - 1]);
  for (let part = parts.pop(); part !== undefined; part = parts.pop()) {
    const [from, to] = part;
    const [a, b] = [ring[from]!, ring[to]!];
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const length = Math.hypot(dx, dz);
    let [most, best] = [FINE * CELLS, -1];
    for (let at = from + 1; at < to; at++) {
      const [x, z] = [ring[at]![0] - a[0], ring[at]![1] - a[1]];
      const off = length === 0 ? Math.hypot(x, z) : Math.abs(x * dz - z * dx) / length;
      if (off > most) [most, best] = [off, at];
    }
    if (best < 0) continue;
    keep[best] = 1;
    parts.push([from, best], [best, to]);
  }
  return ring.filter((_, at) => keep[at]);
}
