// The site uses these in the browser too, so they stand apart from what needs Node.

/** Where a player starts, which everyone knows before the first place has a name. */
export const START_SPOT = {
  demo: "On the beach where you start",
  main: "Near the start of the game",
} as const;

const ISLAND = "Floating island ";
/** The name of an island in the sky, such as `Floating island north of Westford`. */
export const floatingIsland = (direction: string, name: string) =>
  `${ISLAND}${direction.toLowerCase()} of ${name}`;
export const isFloating = (name: string) => name.startsWith(ISLAND);

/** Whether it is the name of a place itself, and not of a spot near one. A place can be called `Plains of Gan`. */
export const isPlaceName = (name: string) =>
  !isFloating(name) &&
  name !== START_SPOT.demo &&
  !/^(?:Near|(?:(?:North|South)(?:east|west)?|East|West) of) /.test(name);

/** The name of a spot within a sentence: `Westford`, `north of Westford` or `the floating island north of Westford`. */
export function spotName(name: string): string {
  if (isPlaceName(name)) return name;
  return `${isFloating(name) ? "the " : ""}${name.charAt(0).toLowerCase()}${name.slice(1)}`;
}

/**
 * Where something is, by the name of a spot: `in Westford`, `north of Westford` or `on the floating island north of
 * Westford`. Some spots have the name of who stands there, and nobody is in a merchant.
 */
export function atPlace(name: string): string {
  if (isFloating(name)) return `on ${spotName(name)}`;
  if (!isPlaceName(name)) return spotName(name);
  return / (?:Merchant|Trader)$/.test(name) ? `at the ${name}` : `in ${name}`;
}
