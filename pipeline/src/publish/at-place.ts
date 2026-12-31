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
/**
 * The word that says what a place is: `Temple` in `Haneyura Temple of the Flower`, and `Caravan` in `Traveling Caravan
 * north of Westford`, as one of several places with a name is called.
 */
const kindIn = (name: string) =>
  name
    .replace(/ (?:of|with|in|(?:north|south)(?:east|west)?|east|west) .*$/, "")
    .split(" ")
    .at(-1) ?? "";
/** `the Wisp Field`, but `Westford` and `Hunter's Camp`. */
const withThe = (name: string) =>
  COMMON.test(kindIn(name)) && !/'s? /.test(name) ? `the ${name}` : name;

/** Whether the name is a plural, such as `Sharabyu Ruins`. */
export const isSeveral = (name: string) => /[^s]s$/.test(kindIn(name));

/** The name of a spot within a sentence: `Westford`, `north of the Wisp Field` or `the floating island north of Westford`. */
export function spotName(name: string): string {
  if (isPlaceName(name)) return name;
  return `${isFloating(name) ? "the " : ""}${name.charAt(0).toLowerCase()}${name.slice(1)}`;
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

const SIDE = /^((?:North|South)(?:east|west)?|East|West) of (.+)$/;
/**
 * Several places in one sentence, each with the words before its name: `in ` and `Westford`. The sides of one place
 * stand together, such as `north, east and south of Westford`, and `count` says how many they are.
 */
export function placesInText<T extends { readonly name: string }>(
  places: readonly T[],
): { readonly before: string; readonly name: string; readonly place: T; readonly count: number }[] {
  const groups = Map.groupBy(places, ({ name }) => SIDE.exec(name)?.[2] ?? name);
  return [...groups].flatMap(([around, own]) => {
    const sided = own.flatMap(({ name }) => SIDE.exec(name)?.[1]?.toLowerCase() ?? []);
    const whole = own.filter(({ name }) => !SIDE.test(name));
    const sides = sided.length < 2 ? sided.join("") : `${sided.slice(0, -1).join(", ")} and ${sided.at(-1)}`; // prettier-ignore
    const [beside] = own.filter(({ name }) => SIDE.test(name));
    return [
      ...whole.map((place) => {
        const name = placeNamed(place.name);
        return { before: atPlace(place.name).slice(0, -name.length), name, place, count: 1 };
      }),
      ...(beside
        ? [{ before: "", name: `${sides} of ${around}`, place: beside, count: sided.length }]
        : []),
    ];
  });
}

/** What stands before a place in a list of them. Behind "north and west of Westford", a comma keeps the last one apart. */
export const beforePlace = (names: readonly string[], at: number, isLast = at === names.length - 1): string => // prettier-ignore
  at === 0 ? "" : !isLast ? ", " : names.slice(0, at + 1).some((name) => name.includes(" and ")) ? ", and " : " and "; // prettier-ignore
