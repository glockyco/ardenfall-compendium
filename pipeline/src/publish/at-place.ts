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

/**
 * What the last word of a name says about its article. The people of the game say "the Wisp Field" and "the Plains of
 * Gan", but "Sinang Hollow", "Sari Outlook" and "Shisivi Wood".
 */
const COMMON =
  /^(?:aquafields|burrow|camp|caravan|cave|cavern|chasm|coast|crags|docks|field|forest|graveyard|hideout|hold|homestead|lighthouse|merchant|plains|plantation|preservium|remains|ruins?|sanctum|settlement|smithy|stream|stronghold|teahouse|temple|trader|watchtower|workshop)$/i;
/** Where a player stands beside or on something and not in it. */
const BESIDE =
  /^(?:caravan|docks|field|homestead|lighthouse|merchant|outlook|remains|stream|trader|watchtower)$/i;
/** The word that says what a place is: `Temple` in `Haneyura Temple of the Flower`. */
const kindIn = (name: string) =>
  name
    .replace(/ (?:of|with) .*$/, "")
    .split(" ")
    .at(-1) ?? "";
/** `the Wisp Field`, but `Westford` and `Hunter's Camp`. */
const withThe = (name: string) =>
  COMMON.test(kindIn(name)) && !/'s? /.test(name) ? `the ${name}` : name;

/** The name of a spot within a sentence: `Westford`, `north of the Wisp Field` or `the floating island north of Westford`. */
export function spotName(name: string): string {
  if (isPlaceName(name)) return name;
  const [, beside = "", place = ""] = /^(.*(?:Near|\bof)) ([A-Z].*)$/.exec(name) ?? [];
  const words = place === "" ? name : `${beside} ${withThe(place)}`;
  return `${isFloating(name) ? "the " : ""}${words.charAt(0).toLowerCase()}${words.slice(1)}`;
}
/** The same with the article of a place, such as `the Wisp Field`, for a sentence that needs no word before it. */
export const placeNamed = (name: string): string =>
  isPlaceName(name) ? withThe(name) : spotName(name);

/**
 * Where something is, by the name of a spot: `in Westford`, `at the Wisp Field`, `north of Westford` or `on the floating
 * island north of Westford`.
 */
export function atPlace(name: string): string {
  if (isFloating(name)) return `on ${spotName(name)}`;
  if (!isPlaceName(name)) return spotName(name);
  const kind = kindIn(name);
  return `${/^coast$/i.test(kind) ? "on" : BESIDE.test(kind) ? "at" : "in"} ${withThe(name)}`;
}
