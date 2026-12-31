// A map beside a page shows the world or one of the interiors in which something of the page lies.
import type { Inside } from "#lib/map/place.ts";
import type { InsideMap, RowSpot } from "./rows.ts";
import { spotName } from "./words.ts";

/** One map that a reader can choose. Without an address, it is the world. */
export interface Scene {
  address?: string;
  name: string;
}

/** Something in the interior with this address, or in the world. */
interface Placed {
  readonly inside?: string | undefined;
}

type Range = readonly [least: number, most: number];

export const rangeOf = (
  { ranges }: Pick<InsideMap, "ranges">,
  { x, y, z }: Pick<RowSpot, "x" | "y" | "z">,
): Range | undefined => ranges[`${x},${y},${z}`];

/** The world first, then the interiors with something in it. The one that shows keeps its tab. */
export function scenesOf(
  insides: readonly InsideMap[],
  spots: readonly Placed[],
  now?: string,
): Scene[] {
  const shown = new Set([now, ...spots.map(({ inside }) => inside)]);
  return [
    { name: "World map" },
    ...insides
      .filter(({ address }) => shown.has(address))
      .map(({ address, name }) => ({ address, name })),
  ];
}

/**
 * The map that a page starts with. That is the world, where the interiors have a mark at each entrance, unless
 * everything lies in one of them.
 */
export function firstScene(spots: readonly Placed[]): string | undefined {
  const all = new Set(spots.map(({ inside }) => inside));
  return all.size === 1 ? [...all][0] : undefined;
}

/** `To Westford`, or `Exit north of Westford`. A single exit is found without that, and its name would cover a small cave. */
const exitTo = (spot: string, isOnly: boolean) =>
  /^[a-z]/.test(spot) && !spot.startsWith("the ")
    ? isOnly
      ? "Exit"
      : `Exit ${spot}`
    : `To ${spot}`;

/** The interior as the map draws it. */
export const drawnOf = ({ area, shapes, ways }: InsideMap): Inside => ({
  area,
  shapes,
  names: ways.map(({ name, x, z }) => ({
    name: exitTo(spotName(name).replace(/^on /, ""), ways.length === 1),
    x,
    y: z,
    isMain: true,
  })),
});

/** How to read the ground of an interior, as far as it needs words. Its shades count only where floors lie over each other. */
export const legendOf = (floors: number): string => (floors > 1 ? "Lighter ground is higher." : "");

/** What the floors of an interior are called, from the highest. */
export const floorNames = (count: number): string[] =>
  count === 2
    ? ["Upper floor", "Lower floor"]
    : count === 3
      ? ["Upper floor", "Middle floor", "Lower floor"]
      : Array.from({ length: count }, (_, at) => `Floor ${count - at}`);

/** How many layers have to go so that a mark shows, starting from as many as are gone now. */
export function liftedFor(
  range: Range | undefined,
  now: number,
  floors: readonly number[],
): number {
  if (!range || (now >= range[0] && now <= range[1])) return now;
  return floors.find((floor) => floor >= range[0] && floor <= range[1]) ?? range[0];
}
/** The floor that shows when this many layers are gone. */
export const floorAt = (lifted: number, floors: readonly number[]) =>
  floors.findLastIndex((floor) => floor <= lifted);
/** The next floor below, and from the lowest one the highest. */
export const nextFloor = (lifted: number, floors: readonly number[]) =>
  floors[(floorAt(lifted, floors) + 1) % floors.length]!;
