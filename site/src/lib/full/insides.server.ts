import { spotKey } from "../../../../pipeline/src/map/interiors.ts";
import type { Spot } from "../../../../pipeline/src/publish/document.ts";
import { interiorMaps, placeDocuments, places } from "./documents.server.ts";
import type { InsideMap, RowSpot } from "./rows.ts";

/** The ways into an interior on the world map. */
const entrancesOf = (address: string): readonly Spot[] =>
  (places.interiors.find((each) => each.address === address)?.entrances ?? []).map(
    ({ spot }) => spot,
  );

/**
 * The spot that the map of an interior shows for something. A room without ground of its own lies far outside of the
 * drawing, so there it is the door that leads to it.
 */
export function onDrawing<T extends Spot>(address: string, spot: T): T {
  if (!interiorMaps.has(address) || isDrawn(address, spot)) return spot;
  const away = ({ x, y, z }: Spot) => Math.hypot(x - spot.x, y - spot.y, z - spot.z);
  const [door] = (placeDocuments.get(address)?.ways ?? [])
    .filter(({ to }) => to.address === address)
    .flatMap(({ here, there }) => [
      { near: here, far: there },
      { near: there, far: here },
    ])
    .filter(({ near }) => isDrawn(address, near))
    .toSorted((a, b) => away(a.far) - away(b.far));
  return door ? { ...spot, ...door.near } : spot;
}
/** Whether the map of an interior reaches as far as a spot. */
export function isDrawn(address: string, { x, z }: Spot): boolean {
  const map = interiorMaps.get(address);
  return [map?.sure, map?.all].some(
    (area) => area && x > area.west && x < area.east && z > area.south && z < area.north,
  );
}

/** Where something of a place lies on the world map, which is where a player gets in when it lies in an interior. */
export function onWorld(spots: readonly (Spot & RowSpot)[], address: string): RowSpot[] {
  const outside = spots.filter(({ map }) => map === "world");
  return outside.length > 0 ? outside : [...entrancesOf(address)];
}

/**
 * Where something of a place lies: on the world map, or in the interior with this address. In one without a map, that
 * is where a player gets in.
 */
export function spotsAt(spots: readonly (Spot & RowSpot)[], address: string): RowSpot[] {
  if (spots.some(({ map }) => map === "world") || !interiorMaps.has(address))
    return onWorld(spots, address);
  return spots.map((spot) => ({ ...onDrawing(address, spot), inside: address }));
}

/** The maps of the interiors in which some of these rows lie, the one with the most spots first. */
export function insidesOf(
  rows: readonly { readonly spots: readonly RowSpot[]; readonly unconfirmed?: string }[],
): InsideMap[] {
  const found = new Map<string, { spots: RowSpot[]; isDoubted: boolean }>();
  for (const { spots, unconfirmed } of rows)
    for (const spot of spots) {
      if (!spot.inside) continue;
      const known = found.get(spot.inside) ?? { spots: [], isDoubted: false };
      known.spots.push(spot);
      if (unconfirmed) known.isDoubted = true;
      found.set(spot.inside, known);
    }
  return [...found]
    .toSorted(([, a], [, b]) => b.spots.length - a.spots.length)
    .map(([address, { spots, isDoubted }]) => insideOf(address, spots, isDoubted));
}

/** The map of an interior beside a page. What is unconfirmed can lie on ground to which no way is known. */
export function insideOf(
  address: string,
  spots: readonly RowSpot[],
  isDoubted: boolean,
): InsideMap {
  const { sure, all } = interiorMaps.get(address)!;
  const drawing = (isDoubted ? all : null) ?? sure ?? all!;
  const ground = drawing === all ? "all" : "sure";
  const { west, east, south, north, floors } = drawing;
  const { name, ways } = placeDocuments.get(address)!;
  const out = ways.filter(({ to }) => to.address !== address);
  const keys = new Set([...spots, ...out.map(({ here }) => here)].map(spotKey));
  return {
    address,
    name,
    area: { west, east, south, north },
    shapes: `/map/interiors/${address}/${ground}.json`,
    floors,
    ranges: Object.fromEntries(Object.entries(drawing.spots).filter(([key]) => keys.has(key))),
    entrances: entrancesOf(address).map(({ x, z }) => ({ x, z })),
    ways: out.map(({ to, here: { x, y, z } }) => ({ name: to.name, x, y, z })),
  };
}
