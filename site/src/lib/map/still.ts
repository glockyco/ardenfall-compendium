// The ground of a map that stands still, for browsers without scripts or WebGL.
import type { WorldMap } from "../../../../pipeline/src/map/world.ts";
import { around, height, width, type Area } from "./area.ts";
import type { Point } from "./camera.ts";

export interface StillGround {
  area: Area;
  /** The tiles under it, each with the ground that it covers. */
  tiles: { src: string; area: Area }[];
}

/** The still map is about this wide, in pixels. Sharp screens show twice as many. */
export const STILL_WIDTH = 340;

/** So much ground lies around the outermost points, and so much is there at least, in metres. */
const MARGIN = 0.14;
const LEAST = 120;
/** So much more lies on each side of the square, for a frame that is wider or higher. */
const BEYOND = 0.3;

/** The ground around these points, in the shape of a square, which fits beside a text and on a phone. */
export function stillOf(map: WorldMap, points: readonly Point[]): StillGround | undefined {
  if (points.length === 0) return undefined;
  const own = around(points.map(({ x, y }) => ({ west: x, east: x, south: y, north: y })));
  const side = Math.max(LEAST, Math.max(width(own), height(own)) * (1 + 2 * MARGIN));
  const [x, y] = [(own.west + own.east) / 2, (own.south + own.north) / 2];
  const area = { west: x - side / 2, east: x + side / 2, south: y - side / 2, north: y + side / 2 };
  const reach = side * (0.5 + BEYOND);
  const seen = { west: x - reach, east: x + reach, south: y - reach, north: y + reach };
  const sharp = Math.ceil(Math.log2((2 * STILL_WIDTH) / side));
  const level = Math.max(map.minZoom, Math.min(map.maxZoom, sharp));
  const size = map.tileSize / 2 ** level;
  const tiles = map.tiles.flatMap((tile) => {
    const [zoom, column, row] = tile.split("/").map(Number) as [number, number, number];
    const ground = { west: column * size, east: (column + 1) * size, south: row * size, north: (row + 1) * size }; // prettier-ignore
    const isSeen = ground.west < seen.east && ground.east > seen.west && ground.south < seen.north && ground.north > seen.south; // prettier-ignore
    return zoom === level && isSeen ? [{ src: `/tiles/${tile}.webp`, area: ground }] : [];
  });
  return { area, tiles };
}
