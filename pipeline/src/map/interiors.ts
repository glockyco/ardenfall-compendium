import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import type { ItemDocument, PlaceDocument, Spot } from "../publish/document.ts";
import type { Evidence } from "../reach/evidence.ts";
import type { Point } from "../reach/shapes.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";

// The game has no picture of an interior from the inside, only of its roof. So this draws the ground that a
// player can walk on, lighter the higher it lies.

/** Pixels for each metre. A small cave gets more of them than a wide one. */
const SHARPEST = 24;
const LARGEST = 2400;
/** The mesh ends this far before a wall, in metres, so the floor goes on for as much. */
const TO_WALL = 0.3;
/** The light line along the edge of the floor, in metres. */
const RIM = 0.3;
/** Ground lies below other ground when this much is between them, in metres. */
const ROOM = 2.5;
/** So many square metres below other ground get no floor of their own, such as the end of a stair. */
const SHARED = 15;
/**
 * A flat part of the mesh that fills its rectangle is the plane that a scene stands on and no room. It has at
 * least this many square metres, fills this share of the rectangle and is flat up to this height, in metres.
 */
const PLANE = { size: 1000, share: 0.9, height: 0.5 };
/** The cells in which the floors are told apart, for each metre. */
const CELLS = 2;
/** The ground ends in a ledge where it drops by this much from one pixel to the next, in metres. */
const LEDGE = 1;
/** Stripes for ground to which no way is known, in metres. */
const STRIPE = 1.4;

const LOW = [96, 62, 48] as const;
const HIGH = [232, 200, 154] as const;
const LINE = [255, 232, 196] as const;

export interface InteriorMap {
  /** Of the page of the interior. */
  readonly address: string;
  /** The ground that a player gets to for certain. Null when there is none. */
  readonly sure: Drawing | null;
  /** The same with the ground to which no way is known, in stripes. Null when there is none. */
  readonly all: Drawing | null;
}

/** The pictures `<address>/<sure or all>-<floor>.webp`. */
export interface Drawing {
  /** The rectangle that each picture shows, in metres. */
  readonly west: number;
  readonly east: number;
  readonly south: number;
  readonly north: number;
  /**
   * How many floors lie above each other. The picture of floor 0 shows the highest ground at each
   * spot, and each further one what lies below that. Where nothing lies below, it shows the same again.
   */
  readonly floors: number;
  /** The first and the last picture with the ground of a spot, by `spotKey`. The others are in all pictures. */
  readonly spots: Readonly<Record<string, readonly [first: number, last: number]>>;
}

export const spotKey = ({ x, y, z }: Pick<Spot, "x" | "y" | "z">): string => `${x},${y},${z}`;

export interface Piece {
  readonly points: readonly Point[];
  readonly isSure: boolean;
}

/** Writes a map of each interior that has a spot in the documents and ground below it. */
export async function publishInteriors(
  { snapshot }: LoadedSnapshot,
  { area }: Pick<Evidence, "area">,
  documents: { readonly places: readonly PlaceDocument[]; readonly items: readonly ItemDocument[] },
  isPublic: boolean,
  output: string,
): Promise<InteriorMap[]> {
  await rm(output, { recursive: true, force: true });
  await mkdir(output, { recursive: true });
  const maps: InteriorMap[] = [];
  const inside = snapshot.maps.find(({ doorName }) => doorName === null);
  const spots = spotsOf(documents);
  if (inside !== undefined) {
    const side = inside.cellSize;
    const cellOf = ({ x, z }: Pick<Point, "x" | "z">) =>
      `${Math.floor(x / side)}/${Math.floor(z / side)}`;
    const proven = Map.groupBy(area.groundOf(inside.id), ([corner]) => cellOf(corner!));
    for (const [address, own] of [...spots].sort(([a], [b]) => a.localeCompare(b, "en"))) {
      const pieces: Piece[] = [
        ...new Set(own.map(cellOf).flatMap((cell) => proven.get(cell) ?? [])),
      ].map((points) => ({ points, isSure: true }));
      // Ground without a known way to it shows where something stands on it. The rest can be a roof.
      if (!isPublic)
        for (const part of area.groundUnder(inside.id, own))
          if (!isPlane(part)) pieces.push(...part.map((points) => ({ points, isSure: false })));
      if (pieces.length > 0) maps.push(await writeInterior(address, pieces, own, output));
    }
  }
  await writeFile(`${output}.json`, `${JSON.stringify(maps, null, 2)}\n`);
  return maps;
}

/** Everything that the documents show inside, by the address of the interior. */
function spotsOf({
  places,
  items,
}: Parameters<typeof publishInteriors>[2]): Map<string, readonly Spot[]> {
  const spots = new Map<string, Map<string, Spot>>();
  const add = (address: string, found: readonly Spot[]): void => {
    const known = spots.get(address) ?? new Map<string, Spot>();
    for (const spot of found) if (spot.map === "interior") known.set(spotKey(spot), spot);
    if (known.size > 0) spots.set(address, known);
  };
  for (const place of places) {
    if (place.type !== "Interior") continue;
    const { address, ways, doors, people, creatures, quests, shops, finds, plants, containers } =
      place;
    for (const { to, here, there } of ways)
      add(address, to.address === address ? [here, there] : [here]);
    for (const row of [
      ...doors,
      ...people,
      ...creatures,
      ...quests,
      ...shops,
      ...finds,
      ...plants,
      ...containers,
    ])
      add(address, row.spots);
  }
  for (const { sources } of items.flatMap(({ versions }) => versions))
    for (const source of sources)
      if (source.place !== null) add(source.place.address, source.spots);
  return new Map([...spots].map(([address, known]) => [address, [...known.values()]]));
}

function isPlane(part: readonly (readonly Point[])[]): boolean {
  const { west, east, south, north, low, high } = extentOf(part);
  const size = part.reduce((sum, points) => sum + sizeOf(points), 0);
  return (
    size >= PLANE.size &&
    size >= PLANE.share * (east - west) * (north - south) &&
    high - low <= PLANE.height
  );
}

/** In square metres, seen from above. */
function sizeOf(points: readonly Point[]): number {
  const twice = points.reduce((sum, { x, z }, at) => {
    const next = points[(at + 1) % points.length]!;
    return sum + x * next.z - next.x * z;
  }, 0);
  return Math.abs(twice) / 2;
}

function extentOf(shape: readonly (readonly Point[])[]) {
  let [west, east, south, north] = [Infinity, -Infinity, Infinity, -Infinity];
  let [low, high] = [Infinity, -Infinity];
  // Loops, because a cave has more corners than a call takes arguments.
  for (const points of shape)
    for (const { x, y, z } of points) {
      [west, east] = [Math.min(west, x), Math.max(east, x)];
      [south, north] = [Math.min(south, z), Math.max(north, z)];
      [low, high] = [Math.min(low, y), Math.max(high, y)];
    }
  return { west, east, south, north, low, high };
}

/** Draws one interior into the folder `<output>/<address>`. */
export async function writeInterior(
  address: string,
  pieces: readonly Piece[],
  spots: readonly Spot[],
  output: string,
): Promise<InteriorMap> {
  const folder = join(output, address);
  await mkdir(folder, { recursive: true });
  const sure = pieces.filter(({ isSure }) => isSure);
  // Ground has the same colour in both.
  const { low, high } = extentOf(pieces.map(({ points }) => points));
  const draw = (some: readonly Piece[], name: string) =>
    writeDrawing(some, spots, { low, high }, join(folder, name));
  return {
    address,
    sure: sure.length > 0 ? await draw(sure, "sure") : null,
    all: sure.length < pieces.length ? await draw(pieces, "all") : null,
  };
}

/** Draws the floors of some ground into `<path>-<floor>.webp`. */
async function writeDrawing(
  pieces: readonly Piece[],
  spots: readonly Spot[],
  { low, high }: { readonly low: number; readonly high: number },
  path: string,
): Promise<Drawing> {
  const extent = extentOf(pieces.map(({ points }) => points));
  const [west, south] = [Math.floor(extent.west) - 1, Math.floor(extent.south) - 1];
  const [east, north] = [Math.ceil(extent.east) + 1, Math.ceil(extent.north) + 1];
  const [width, height] = [east - west, north - south];
  const gridOf = (scale: number): Grid => ({
    west,
    north,
    scale,
    width: width * scale,
    height: height * scale,
  });

  const coarse = gridOf(CELLS);
  const layers: Layer[] = [];
  for (;;) {
    const next = below(layers.at(-1), pieces, coarse);
    const size = next.heights.reduce((sum, y) => sum + (y === NONE ? 0 : 1), 0) / CELLS ** 2;
    if (size === 0 || (layers.length > 0 && size < SHARED)) break;
    layers.push(next);
  }

  const grid = gridOf(Math.min(SHARPEST, Math.floor(LARGEST / Math.max(width, height))));
  let layer: Layer | undefined;
  let shown: Layer | undefined;
  for (let floor = 0; floor < layers.length; floor++) {
    layer = below(layer, pieces, grid);
    shown = over(layer, shown);
    await sharp(paint(shown, grid, low, high), {
      raw: { width: grid.width, height: grid.height, channels: 4 },
    })
      .webp({ quality: 72, alphaQuality: 80, effort: 6 })
      .toFile(`${path}-${floor}.webp`);
  }

  return {
    west,
    east,
    south,
    north,
    floors: layers.length,
    spots: Object.fromEntries(
      spots.flatMap((spot) => {
        const floors = floorsOf(spot, layers, coarse);
        const isEverywhere = floors[0] === 0 && floors[1] === layers.length - 1;
        return isEverywhere ? [] : [[spotKey(spot), floors]];
      }),
    ),
  };
}

/** A picture of `scale` cells for each metre, whose rows go from the north to the south. */
interface Grid {
  readonly west: number;
  readonly north: number;
  readonly scale: number;
  readonly width: number;
  readonly height: number;
}

/** The height of the ground in each cell of a grid. */
interface Layer {
  readonly heights: Float32Array;
  readonly isDoubtful: Uint8Array;
}
/** The height of a cell without ground. */
const NONE = -Infinity;

/** The highest ground in each cell, or the highest that has room for a player below another layer. */
function below(
  above: Layer | undefined,
  pieces: readonly Piece[],
  { west, north, scale, width, height }: Grid,
): Layer {
  const heights = new Float32Array(width * height).fill(NONE);
  const isDoubtful = new Uint8Array(width * height);
  for (const { points, isSure } of pieces) {
    const placed = points.map(({ x, y, z }) => ({
      x: (x - west) * scale,
      y,
      z: (north - z) * scale,
    }));
    fill(placed, width, height, (at, y) => {
      if (above !== undefined && y >= above.heights[at]! - ROOM) return;
      if (y <= heights[at]!) return;
      heights[at] = y;
      isDoubtful[at] = isSure ? 0 : 1;
    });
  }
  return { heights, isDoubtful };
}

/** A layer, and what another one shows where it has no ground. */
function over(layer: Layer, other: Layer | undefined): Layer {
  if (other === undefined) return layer;
  const isEmpty = layer.heights.map((y) => (y === NONE ? 1 : 0));
  return {
    heights: layer.heights.map((y, at) => (isEmpty[at] ? other.heights[at]! : y)),
    isDoubtful: layer.isDoubtful.map((is, at) => (isEmpty[at] ? other.isDoubtful[at]! : is)),
  };
}

/** The first and the last floor that shows the ground of a spot. Without known ground, that is all of them. */
function floorsOf(
  { x, y, z }: Spot,
  layers: readonly Layer[],
  { west, north, scale, width, height }: Grid,
): [first: number, last: number] {
  const [column, row] = [Math.floor((x - west) * scale), Math.floor((north - z) * scale)];
  const reach = 3 * scale;
  let [best, least] = [[0, layers.length - 1] as [number, number], Infinity];
  for (let to = Math.max(0, row - reach); to <= Math.min(height - 1, row + reach); to++)
    for (let at = Math.max(0, column - reach); at <= Math.min(width - 1, column + reach); at++) {
      const heights = layers
        .map((layer) => layer.heights[to * width + at]!)
        .filter((ground) => ground !== NONE);
      for (const [floor, ground] of heights.entries()) {
        // Nothing stands far below its ground.
        const up = y - ground;
        const far =
          Math.hypot(at - column, to - row) / scale + (up < -0.5 ? -4 * up : Math.abs(up));
        if (far >= least) continue;
        least = far;
        best = [floor, floor === heights.length - 1 ? layers.length - 1 : floor];
      }
    }
  return best;
}

/** Visits the cells whose middle lies in a piece without a dent, with its height there. */
function fill(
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

/** Colours the ground, four bytes for each pixel. */
function paint(shown: Layer, { scale, width, height }: Grid, low: number, high: number): Buffer {
  const heights = shown.heights.slice();
  const isDoubtful = shown.isDoubtful.slice();
  // There is a metre without ground around all of it, so no step leaves the picture.
  const steps = [-1, 1, -width, width];
  // The ground grows up to the walls, and each new pixel takes the height of the one beside it.
  let edge: number[] = [];
  for (let at = 0; at < heights.length; at++)
    if (heights[at] !== NONE && steps.some((step) => heights[at + step] === NONE)) edge.push(at);
  for (let step = 0; step < Math.round(TO_WALL * scale); step++) {
    const next: number[] = [];
    for (const from of edge)
      for (const to of steps.map((by) => from + by)) {
        if (heights[to] !== NONE) continue;
        heights[to] = heights[from]!;
        isDoubtful[to] = isDoubtful[from]!;
        next.push(to);
      }
    edge = next;
  }

  const thick = Math.max(2, Math.round(RIM * scale));
  const line = new Uint8Array(width * height);
  edge = [];
  for (let at = 0; at < heights.length; at++) {
    if (heights[at] === NONE) continue;
    if (!steps.some((step) => heights[at + step]! < heights[at]! - LEDGE)) continue;
    line[at] = thick;
    edge.push(at);
  }
  for (let left = thick - 1; left > 0; left--) {
    const next: number[] = [];
    for (const from of edge)
      for (const to of steps.map((by) => from + by)) {
        if (line[to] !== 0 || Math.abs(heights[to]! - heights[from]!) > LEDGE) continue;
        line[to] = left;
        next.push(to);
      }
    edge = next;
  }

  const pixels = Buffer.alloc(width * height * 4);
  for (let at = 0; at < heights.length; at++) {
    if (heights[at] === NONE) continue;
    const share = high > low ? (heights[at]! - low) / (high - low) : 0.5;
    const across = (at % width) + Math.floor(at / width);
    const isStripe = across % (2 * STRIPE * scale) < STRIPE * scale;
    const dim = isDoubtful[at] ? (isStripe ? 0.8 : 0.5) : 1;
    const light = (line[at]! / thick) * 0.55;
    for (const channel of [0, 1, 2] as const) {
      const ground = LOW[channel] + (HIGH[channel] - LOW[channel]) * share;
      pixels[at * 4 + channel] = Math.round((ground + (LINE[channel] - ground) * light) * dim);
    }
    pixels[at * 4 + 3] = 255;
  }
  return pixels;
}
