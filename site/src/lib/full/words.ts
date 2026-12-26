/** `A, B and C`. */
export const and = (names: readonly string[], last = "and") =>
  names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} ${last} ${names.at(-1)}`;

export const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** The name of a spot within a sentence: `Westford` or `north of Westford`. */
export const spotName = (name: string) =>
  /^(?:Near|High above|[A-Z][a-z]+ of) /.test(name) ? lower(name) : name;
/** Where something is, by the name of a spot: `in Westford` or `north of Westford`. */
export const atPlace = (name: string) => (spotName(name) === name ? `in ${name}` : spotName(name));

/** A plain word such as `Grave marker` gets an article, and a name of its own keeps its capitals. */
export const isPlain = (name: string) => !/\s\p{Lu}/u.test(name);
export const one = (name: string) =>
  isPlain(name) ? `${/^[aeiou]/i.test(name) ? "an" : "a"} ${lower(name)}` : name;
/** `barrels` or `Dead Looters`, inside a sentence. */
export const several = (name: string) =>
  /shelf$/.test(name)
    ? `${lower(name).slice(0, -1)}ves`
    : `${isPlain(name) ? lower(name) : name}${/(?:s|x|ch|sh)$/.test(name) ? "es" : "s"}`;
