/** `A, B and C`. */
export const and = (names: readonly string[], last = "and") =>
  names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} ${last} ${names.at(-1)}`;

export const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** The name of a spot within a sentence: `Westford` or `north of Westford`. */
export const spotName = (name: string) =>
  /^(?:Near|High above|[A-Z][a-z]+ of) /.test(name) ? lower(name) : name;
/** Where something is, by the name of a spot: `in Westford` or `north of Westford`. */
export const atPlace = (name: string) => (spotName(name) === name ? `in ${name}` : spotName(name));
