import { spotKey } from "../../../../pipeline/src/map/interiors.ts";
import type { Spot } from "../../../../pipeline/src/publish/document.ts";
import { interiorMaps, placeDocuments, places } from "./documents.server.ts";
import type { InsideMap, RowSpot } from "./rows.ts";

/** The ways into an interior on the world map. */
const entrancesOf = (address: string): readonly Spot[] =>
  (places.interiors.find((each) => each.address === address)?.entrances ?? []).map(
    ({ spot }) => spot,
  );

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
  return spots.map((spot) => ({ ...spot, inside: address }));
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
