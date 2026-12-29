import { atPlace, isPlaceName, spotName } from "../../../../pipeline/src/publish/at-place.ts";

/** `A, B and C`. */
export const and = (names: readonly string[], last = "and") =>
  names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} ${last} ${names.at(-1)}`;

/** `A, B, C and 12 more`, for a description of a list. */
export const someOf = (names: readonly string[]) =>
  names.length <= 4 ? and(names) : `${names.slice(0, 3).join(", ")} and ${names.length - 3} more`;

export const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
export const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Where something is, in two parts for a link that begins with the name: `in ` and `Westford`. */
export const splitPlace = (name: string): readonly [before: string, name: string] => [
  atPlace(name).slice(0, -spotName(name).length),
  spotName(name),
];
export { atPlace, isPlaceName, spotName };

/** A plain word such as `Grave marker` gets an article, and a name of its own keeps its capitals. */
export const isPlain = (name: string) => !/\s\p{Lu}/u.test(name);
export const one = (name: string) =>
  isPlain(name) ? `${/^[aeiou]/i.test(name) ? "an" : "a"} ${lower(name)}` : name;
/** `barrels` or `Dead Looters`, inside a sentence. Goods are several already. */
export const several = (name: string) =>
  /shelf$/.test(name)
    ? `${lower(name).slice(0, -1)}ves`
    : `${isPlain(name) ? lower(name) : name}${/goods$/i.test(name) ? "" : /(?:s|x|ch|sh)$/.test(name) ? "es" : "s"}`;

/** A text in which no line breaks between a number and its unit, or a name and its number such as `Agility 5`. */
export const kept = (text: string) =>
  text
    .replace(/(\d) (m|s|XP)\b/g, "$1\u00a0$2")
    .replace(/(\p{Lu}\p{Ll}+) (?=\d+(?!\d*:))/gu, "$1\u00a0");
