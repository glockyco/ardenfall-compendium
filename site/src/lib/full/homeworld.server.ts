import { placeDocuments, places, worldMap } from "./documents.server.ts";
import { regions } from "./marks.server.ts";
import { placePath } from "./placelinks.ts";
import { worldPicture } from "./worldpicture.server.ts";

/**
 * The whole world for home, as one picture with the names of the regions and towns on it. Everything stands in
 * shares of the width and height, so that it keeps its place at every size.
 */
export function homeWorld() {
  const { west, east, south, north } = worldMap;
  const [width, height] = [east - west, north - south];
  const right = (x: number) => ((x - west) / width) * 100;
  const down = (y: number) => ((north - y) / height) * 100;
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
    picture: worldPicture,
    regions: shown.slice(towns.length),
    towns,
  };
}
