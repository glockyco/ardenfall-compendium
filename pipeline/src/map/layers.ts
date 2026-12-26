import type { Point } from "../reach/shapes.ts";

// The ground of an interior as a stack of layers. Ground that lies above other ground can't share a picture with
// it, so the two get layers of their own, and all other ground goes with the one that is closer on foot.

/** Cells for each metre. */
export const CELLS = 4;
/** Ground lies below other ground when a player fits between them, in metres. */
const ROOM = 1.8;
/** So many square metres below other ground get no layer, such as the end of a stair. */
const SHARED = 4;
/** Ground beside a cover belongs to it up to this far away on foot, in metres, so that all of it lifts at once. */
const AROUND = 3;
/** Two pieces of ground this far apart in height don't belong together, in metres. */
export const LEDGE = 1;
/** So far below other ground, on foot from where it comes out, nobody sees what belongs together. In metres. */
const OUT_OF_SIGHT = 5;
/** So much ground out of sight makes a floor, in square metres. */
const ROOMY = 10;
/** What a step costs across the void between two pieces of ground, compared with one on the ground. */
const VOID = 4;
/** What a metre up or down costs, compared with a metre ahead. */
const CLIMB = 3;

export interface Piece {
  readonly points: readonly Point[];
  readonly isSure: boolean;
}
/** Cells of a rectangle, whose rows go from the north to the south. */
export interface Grid {
  readonly west: number;
  readonly north: number;
  readonly width: number;
  readonly height: number;
}
/** The height of the ground in each cell, or `NONE`. */
export interface Layer {
  readonly heights: Float32Array;
  readonly isDoubtful: Uint8Array;
}
export const NONE = -Infinity;

/** The layers from the highest to the lowest. */
export function layersOf(pieces: readonly Piece[], grid: Grid): Layer[] {
  const cells = columnsOf(pieces, grid);
  const layers: Layer[] = [];
  let rest = cells;
  for (;;) {
    dropSlivers(rest, grid);
    if (rest.every((column) => column.length < 2)) {
      layers.push(flat(rest));
      return layers;
    }
    const isUpper = split(rest, grid);
    layers.push(flat(rest.map((column, at) => column.filter((_, index) => isUpper(at, index)))));
    rest = rest.map((column, at) => column.filter((_, index) => !isUpper(at, index)));
  }
}

/** A circle around ground on another floor, in metres. */
export interface Stack {
  readonly x: number;
  readonly z: number;
  readonly radius: number;
}
/** What a reader can choose, each as the number of layers that it takes away, and where that shows other ground. */
export interface Floors {
  readonly floors: readonly number[];
  readonly stacks: readonly Stack[];
}

/**
 * Which numbers of lifted layers show another floor. Mostly that is only 0: a ledge over a hall or two passages that
 * cross need no choice, because the ground below comes out beside them. A floor lies below other ground for so far
 * that nobody sees where it goes on.
 */
export function floorsOf(layers: readonly Layer[], grid: Grid): Floors {
  const { width } = grid;
  const cells = layers[0]!.heights.length;
  const steps = new Uint32Array(cells * layers.length).fill(0xffffffff);
  const isCovered = (number: number, at: number) =>
    layers.slice(0, number).some(({ heights }) => heights[at] !== NONE);
  let edge: number[] = [];
  for (const [number, { heights }] of layers.entries())
    for (let at = 0; at < cells; at++)
      if (heights[at] !== NONE && !isCovered(number, at)) edge.push(number * cells + at);
  for (const node of edge) steps[node] = 0;
  for (let walked = 1; walked <= OUT_OF_SIGHT * CELLS && edge.length > 0; walked++) {
    const next: number[] = [];
    for (const node of edge) {
      const at = node % cells;
      const y = layers[(node - at) / cells]!.heights[at]!;
      for (const to of [at - 1, at + 1, at - width, at + width])
        for (const [number, { heights }] of layers.entries()) {
          if (steps[number * cells + to] !== 0xffffffff) continue;
          if (heights[to] === undefined || Math.abs(heights[to] - y) > LEDGE) continue;
          steps[number * cells + to] = walked;
          next.push(number * cells + to);
        }
    }
    edge = next;
  }
  const floors = [0];
  const stacks: Stack[] = [];
  for (const [number, { heights }] of layers.entries()) {
    const hidden: number[] = [];
    for (let at = 0; at < cells; at++)
      if (heights[at] !== NONE && steps[number * cells + at] === 0xffffffff) hidden.push(at);
    if (hidden.length < ROOMY * CELLS ** 2) continue;
    floors.push(number);
    stacks.push(...circlesOf(hidden, grid));
  }
  return { floors, stacks: joined(stacks) };
}

/** A circle around each part of the cells that hangs together. */
function circlesOf(cells: readonly number[], { west, north, width }: Grid): Stack[] {
  const left = new Set(cells);
  const circles: Stack[] = [];
  for (const first of cells) {
    if (!left.delete(first)) continue;
    const part = [first];
    for (const at of part)
      for (const to of [at - 1, at + 1, at - width, at + width]) if (left.delete(to)) part.push(to);
    if (part.length < SHARED * CELLS ** 2) continue;
    const spots = part.map((at) => [at % width, Math.floor(at / width)] as const);
    const between = (values: readonly number[]) =>
      (values.reduce((a, b) => Math.min(a, b)) + values.reduce((a, b) => Math.max(a, b)) + 1) / 2;
    const [x, z] = [between(spots.map(([column]) => column)), between(spots.map(([, row]) => row))];
    const far = spots.reduce((most, [column, row]) => Math.max(most, Math.hypot(column + 0.5 - x, row + 0.5 - z)), 0); // prettier-ignore
    circles.push({ x: west + x / CELLS, z: north - z / CELLS, radius: far / CELLS + 1 });
  }
  return circles;
}

/** Circles that meet become one. */
function joined(circles: readonly Stack[]): Stack[] {
  const apart: Stack[] = [];
  for (const circle of circles) {
    const at = apart.findIndex(({ x, z, radius }) => Math.hypot(x - circle.x, z - circle.z) < radius + circle.radius); // prettier-ignore
    if (at === -1) {
      apart.push(circle);
      continue;
    }
    const [other] = apart.splice(at, 1);
    return joined([...apart, around(circle, other!), ...circles.slice(circles.indexOf(circle) + 1)]); // prettier-ignore
  }
  return apart;
}

/** The smallest circle around two. */
function around(one: Stack, other: Stack): Stack {
  const [large, small] = one.radius >= other.radius ? [one, other] : [other, one];
  const apart = Math.hypot(small.x - large.x, small.z - large.z);
  if (apart + small.radius <= large.radius) return large;
  const radius = (apart + large.radius + small.radius) / 2;
  const share = (radius - large.radius) / apart;
  return {
    x: large.x + (small.x - large.x) * share,
    z: large.z + (small.z - large.z) * share,
    radius,
  };
}

interface Ground {
  readonly y: number;
  readonly isSure: boolean;
}

const flat = (cells: readonly (readonly Ground[])[]): Layer => ({
  heights: Float32Array.from(cells, ([top]) => top?.y ?? NONE),
  isDoubtful: Uint8Array.from(cells, ([top]) => (top?.isSure === false ? 1 : 0)),
});

/** The ground in each cell from the highest. Of two that leave no room for a player, the higher one counts. */
function columnsOf(pieces: readonly Piece[], { west, north, width, height }: Grid): Ground[][] {
  const cells = Array.from({ length: width * height }, (): Ground[] => []);
  for (const { points, isSure } of pieces) {
    const placed = points.map(({ x, y, z }) => ({
      x: (x - west) * CELLS,
      y,
      z: (north - z) * CELLS,
    }));
    fill(placed, width, height, (at, y) => cells[at]!.push({ y, isSure }));
  }
  return cells.map((column) => {
    const kept: Ground[] = [];
    for (const ground of column.sort((a, b) => b.y - a.y))
      if (kept.length === 0 || kept.at(-1)!.y - ground.y >= ROOM) kept.push(ground);
    return kept;
  });
}

/** Leaves out the ground below other ground where there is only a little of it. */
function dropSlivers(cells: Ground[][], { width }: Grid): void {
  const seen = new Uint8Array(cells.length);
  for (let from = 0; from < cells.length; from++) {
    if (seen[from] || cells[from]!.length < 2) continue;
    const patch = [from];
    seen[from] = 1;
    for (let next = 0; next < patch.length; next++)
      for (const to of [-1, 1, -width, width].map((step) => patch[next]! + step)) {
        if (seen[to] || (cells[to]?.length ?? 0) < 2) continue;
        seen[to] = 1;
        patch.push(to);
      }
    if (patch.length < SHARED * CELLS ** 2) for (const at of patch) cells[at]!.length = 1;
  }
}

/**
 * Tells the highest layer from what lies below. Ground above other ground is the one, ground below other ground
 * the other, and the rest goes with what is closer.
 */
function split(cells: readonly (readonly Ground[])[], { width }: Grid) {
  const starts = new Uint32Array(cells.length + 1);
  for (const [at, column] of cells.entries())
    // A cell without ground can be crossed too.
    starts[at + 1] = starts[at]! + Math.max(1, column.length);
  const total = starts[cells.length]!;
  const sides = new Uint8Array(total);
  const heights = new Float32Array(total);
  const queue: number[][] = [];
  const costs = new Uint32Array(total).fill(0xffffffff);
  const cellOf = new Uint32Array(total);
  const reach = (node: number, cost: number, side: number, y: number): void => {
    if (cost >= costs[node]!) return;
    costs[node] = cost;
    sides[node] = side;
    heights[node] = y;
    (queue[cost] ??= []).push(node);
  };
  for (const [at, column] of cells.entries())
    for (let index = 0; index < Math.max(1, column.length); index++) {
      cellOf[starts[at]! + index] = at;
      if (column.length > 1) reach(starts[at]! + index, 0, index === 0 ? 1 : 2, column[index]!.y);
    }
  for (let cost = 0; cost < Math.min(queue.length, 4 * AROUND * CELLS); cost++)
    for (const node of queue[cost] ?? []) {
      if (costs[node] !== cost) continue;
      const at = cellOf[node]!;
      for (const to of [at - 1, at + 1, at - width, at + width]) {
        const column = cells[to];
        if (column === undefined || Math.abs((to % width) - (at % width)) > 1) continue;
        if (column.length === 0) reach(starts[to]!, cost + 4 * VOID, sides[node]!, heights[node]!);
        for (const [index, { y }] of column.entries()) {
          const climb = Math.round(4 * CLIMB * CELLS * Math.abs(y - heights[node]!));
          reach(starts[to]! + index, cost + 4 + climb, sides[node]!, y);
        }
      }
    }
  return (at: number, index: number) => sides[starts[at]! + index] === 1;
}

/** Visits the cells whose middle lies in a piece without a dent, with its height there. */
export function fill(
  points: readonly Point[],
  width: number,
  height: number,
  visit: (at: number, y: number) => void,
): void {
  const [a, b, c] = points;
  if (a === undefined || b === undefined || c === undefined) return;
  const whole = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z);
  if (whole === 0) return;
  const xs = points.map(({ x }) => x);
  const zs = points.map(({ z }) => z);
  const right = Math.min(width - 1, Math.floor(Math.max(...xs)));
  const last = Math.min(height - 1, Math.floor(Math.max(...zs)));
  for (let row = Math.max(0, Math.floor(Math.min(...zs))); row <= last; row++) {
    for (let column = Math.max(0, Math.floor(Math.min(...xs))); column <= right; column++) {
      const [x, z] = [column + 0.5, row + 0.5];
      const isIn = points.every((from, at) => {
        const to = points[(at + 1) % points.length]!;
        const side = (to.x - from.x) * (z - from.z) - (to.z - from.z) * (x - from.x);
        return side * whole >= 0;
      });
      if (!isIn) continue;
      const u = ((x - a.x) * (c.z - a.z) - (c.x - a.x) * (z - a.z)) / whole;
      const v = ((b.x - a.x) * (z - a.z) - (x - a.x) * (b.z - a.z)) / whole;
      visit(row * width + column, a.y + u * (b.y - a.y) + v * (c.y - a.y));
    }
  }
}
