import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { ItemDocument, PlaceDocument, Spot } from "../publish/document.ts";
import type { Evidence } from "../reach/evidence.ts";
import type { Point } from "../reach/shapes.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import {
  CELLS,
  floorsOf,
  type Grid,
  type Layer,
  layersOf,
  NONE,
  type Piece,
  type Stack,
} from "./layers.ts";
import { type Outline, outlineOf } from "./outline.ts";

// The game has no picture of an interior from the inside, only of its roof. So this draws the ground that a
// player can walk on, as shapes that the site colours by their height.

/**
 * A flat part of the mesh that fills its rectangle is the plane that a scene stands on and no room. It has at
 * least this many square metres, fills this share of the rectangle and is flat up to this height, in metres.
 */
const PLANE = { size: 1000, share: 0.9, height: 0.5 };
/** The steps in height that a drawing can have, in metres, and how many of them it has at most. */
const STEPS = { sizes: [0.5, 1, 2, 3, 5], most: 20 };

export interface InteriorMap {
  /** Of the page of the interior. */
  readonly address: string;
  /** The ground that a player gets to for certain. Null when there is none. */
  readonly sure: Drawing | null;
  /** The same with the ground to which no way is known, in stripes. Null when there is none. */
  readonly all: Drawing | null;
}

/** The shapes are in `<address>/<sure or all>.json`. */
export interface Drawing {
  /** The rectangle around the ground, in metres. */
  readonly west: number;
  readonly east: number;
  readonly south: number;
  readonly north: number;
  /**
   * The floors that a reader can choose, each as the number of layers that it takes away, such as 0 and 1. A single
   * 0 says that one drawing shows everything.
   */
  readonly floors: readonly number[];
  /**
   * How many layers have to be gone at least and at most to show the ground of a spot, by `spotKey`. The ground of
   * the others always shows.
   */
  readonly spots: Readonly<Record<string, readonly [least: number, most: number]>>;
}
/** What `<address>/<sure or all>.json` holds. */
export interface Shapes {
  /** The heights of the lowest and the highest ground of the interior, in metres. */
  readonly low: number;
  readonly high: number;
  /** From the highest layer to the lowest. */
  readonly layers: readonly Outline[];
  /** Where the floors show different ground. */
  readonly stacks: readonly Stack[];
}

export const spotKey = ({ x, y, z }: Pick<Spot, "x" | "y" | "z">): string => `${x},${y},${z}`;

/** Writes a map of each interior that has a spot in the documents and ground below it. */
export async function publishInteriors(
  loaded: LoadedSnapshot,
  evidence: Pick<Evidence, "area">,
  documents: Documents,
  isPublic: boolean,
  output: string,
): Promise<InteriorMap[]> {
  await rm(output, { recursive: true, force: true });
  await mkdir(output, { recursive: true });
  const maps: InteriorMap[] = [];
  for (const { address, pieces, spots } of groundsOf(loaded, evidence, documents, isPublic))
    maps.push(await writeInterior(address, pieces, spots, output));
  await writeFile(`${output}.json`, `${JSON.stringify(maps, null, 2)}\n`);
  return maps;
}

interface Documents {
  readonly places: readonly PlaceDocument[];
  readonly items: readonly ItemDocument[];
}

/** The ground of each interior that has a spot in the documents and ground below it, with its spots. */
export function groundsOf(
  { snapshot }: LoadedSnapshot,
  { area }: Pick<Evidence, "area">,
  documents: Documents,
  isPublic: boolean,
): { address: string; pieces: Piece[]; spots: readonly Spot[] }[] {
  const grounds: { address: string; pieces: Piece[]; spots: readonly Spot[] }[] = [];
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
      if (pieces.length > 0) grounds.push({ address, pieces, spots: own });
    }
  }
  return grounds;
}

/** Everything that the documents show inside, by the address of the interior. */
function spotsOf({ places, items }: Documents): Map<string, readonly Spot[]> {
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
    writeDrawing(some, spots, { low, high }, join(folder, `${name}.json`));
  return {
    address,
    sure: sure.length > 0 ? await draw(sure, "sure") : null,
    all: sure.length < pieces.length ? await draw(pieces, "all") : null,
  };
}

async function writeDrawing(
  pieces: readonly Piece[],
  spots: readonly Spot[],
  { low, high }: { readonly low: number; readonly high: number },
  path: string,
): Promise<Drawing> {
  const extent = extentOf(pieces.map(({ points }) => points));
  const [west, south] = [Math.floor(extent.west) - 1, Math.floor(extent.south) - 1];
  const [east, north] = [Math.ceil(extent.east) + 1, Math.ceil(extent.north) + 1];
  const grid: Grid = {
    west,
    north,
    width: (east - west) * CELLS,
    height: (north - south) * CELLS,
  };
  const layers = layersOf(pieces, grid);
  const step = STEPS.sizes.find((size) => (high - low) / size <= STEPS.most) ?? STEPS.sizes.at(-1)!;
  const { floors, stacks } = floorsOf(layers, grid);
  const shapes: Shapes = {
    low,
    high,
    layers: layers.map((_, number) => outlineOf(layers, number, grid, step)),
    stacks,
  };
  await writeFile(path, `${JSON.stringify(shapes)}\n`);
  return {
    west,
    east,
    south,
    north,
    floors,
    spots: Object.fromEntries(
      spots.flatMap((spot) => {
        const range = rangeOf(spot, layers, grid);
        const isAlways = range[0] === 0 && range[1] === layers.length - 1;
        return isAlways ? [] : [[spotKey(spot), range]];
      }),
    ),
  };
}

/** How many layers have to be gone at least and at most to show the ground of a spot. */
function rangeOf(
  { x, y, z }: Spot,
  layers: readonly Layer[],
  { west, north, width, height }: Grid,
): [least: number, most: number] {
  const [column, row] = [Math.floor((x - west) * CELLS), Math.floor((north - z) * CELLS)];
  const reach = 3 * CELLS;
  let [best, closest] = [[0, layers.length - 1] as [number, number], Infinity];
  for (let to = Math.max(0, row - reach); to <= Math.min(height - 1, row + reach); to++)
    for (let at = Math.max(0, column - reach); at <= Math.min(width - 1, column + reach); at++) {
      let above = 0;
      for (const [number, { heights }] of layers.entries()) {
        const ground = heights[to * width + at]!;
        if (ground === NONE) continue;
        // Nothing stands far below its ground.
        const up = y - ground;
        const far =
          Math.hypot(at - column, to - row) / CELLS + (up < -0.5 ? -4 * up : Math.abs(up));
        if (far < closest) [best, closest] = [[above, number], far];
        above = number + 1;
      }
    }
  return best;
}
