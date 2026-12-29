import { placeDocuments, places, worldMap } from "./documents.server.ts";
import { regions } from "./marks.server.ts";
import { placePath } from "./placelinks.ts";

/** The level of the map with about one pixel for each metre, which is sharp in the width of a column. */
const LEVEL = 0;

/**
 * The whole world for home, as one picture of tiles with the names of the regions and towns on it. Everything stands in
 * shares of the width and height, so that it keeps its place at every size.
 */
export function homeWorld() {
  const { west, east, south, north, tileSize, tiles } = worldMap;
  const [width, height] = [east - west, north - south];
  const right = (x: number) => ((x - west) / width) * 100;
  const down = (y: number) => ((north - y) / height) * 100;
  const size = tileSize / 2 ** LEVEL;
  const named = (name: string, address: string, x: number, y: number) => ({ name, href: placePath({ name, address }), right: right(x), down: down(y) }); // prettier-ignore
  const towns = places.outdoors
    .filter(({ address }) => placeDocuments.get(address)?.type === "Settlement")
    .map(({ name, address, centre }) => named(name, address, centre.x, centre.z));
  /** How far two names stand from each other, where less than 1 means that they touch. */
  type Spot = Pick<(typeof towns)[number], "right" | "down">;
  const apart = (a: Spot, b: Spot) => Math.max(Math.abs(a.right - b.right) / 24, Math.abs(a.down - b.down) / 8); // prettier-ignore
  const shown = [...towns];
  // A region whose middle has a name already takes the one of its places that is farthest from all names.
  for (const { name, address, x, y } of regions()) {
    const own = placeDocuments.get(address)!.places.flatMap((place) => placeDocuments.get(place.address)?.centre ?? []); // prettier-ignore
    const spots = [{ x, z: y }, ...own].map((spot) => named(name, address, spot.x, spot.z));
    const room = (spot: Spot) => Math.min(...shown.map((other) => apart(spot, other)));
    const [middle] = spots;
    shown.push(room(middle!) >= 1 ? middle! : spots.toSorted((a, b) => room(b) - room(a))[0]!);
  }
  return {
    shape: width / height,
    tiles: tiles.flatMap((tile) => {
      const [level, column, row] = tile.split("/").map(Number) as [number, number, number];
      if (level !== LEVEL) return [];
      return {
        src: `/tiles/${tile}.webp`,
        right: right(column * size),
        down: down((row + 1) * size),
        width: (size / width) * 100,
        height: (size / height) * 100,
      };
    }),
    regions: shown.slice(towns.length),
    towns,
  };
}
