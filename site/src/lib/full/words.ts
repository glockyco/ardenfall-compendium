import {
  atPlace,
  beforePlace,
  isPlaceName,
  placeNamed,
  placesInText,
  spotName,
} from "../../../../pipeline/src/publish/at-place.ts";
import { pluralOf } from "../../../../pipeline/src/publish/plural.ts";

/** `A, B and C`. */
export const and = (names: readonly string[], last = "and") =>
  names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} ${last} ${names.at(-1)}`;

/** `A, B, C and 12 more`, for a description of a list. */
export const someOf = (names: readonly string[]) =>
  names.length <= 4 ? and(names) : `${names.slice(0, 3).join(", ")} and ${names.length - 3} more`;

export const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
export const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
export const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Where something is, in two parts for a link that begins with the name: `in ` and `Westford`. */
export const splitPlace = (name: string): readonly [before: string, name: string] => [
  atPlace(name).slice(0, -spotName(name).length),
  spotName(name),
];
/** The article of a place before a link to it: `the ` of the Wisp Field, and nothing of Westford. */
export const theOf = (name: string) => (placeNamed(name) === `the ${name}` ? "the " : "");
export { atPlace, beforePlace, isPlaceName, placeNamed as placeInText, placesInText, spotName };

/** `2`, `2 or 3` or `2 to 4`, because nothing lies between two neighbors. */
export const span = (from: number, to: number) =>
  from === to
    ? `${from}`
    : `${from} ${Number.isInteger(from) && to - from === 1 ? "or" : "to"} ${to}`;
/** `midnight` or `6:00`. */
export const clock = (hour: number) => (hour % 24 === 0 ? "midnight" : `${hour % 24}:00`);
/** Stands for the way to something that only the files of the game have. */
export const NO_WAY = "You can't get it";

/** A plain word such as `Grave marker` gets an article, and a name of its own keeps its capitals. */
export const isPlain = (name: string) => !/\s\p{Lu}/u.test(name);
export const one = (name: string) =>
  isPlain(name) ? `${/^[aeiou]/i.test(name) ? "an" : "a"} ${lower(name)}` : name;
/** `barrels` or `Dead Looters`, inside a sentence. Goods are several already. */
export const several = (name: string) => pluralOf(isPlain(name) ? lower(name) : name);

/** A text in which no line breaks between a number and its unit, or a name and its number such as `Agility 5`. */
export const kept = (text: string) =>
  text
    .replace(/(\d) (m|s|XP)\b/g, "$1\u00a0$2")
    .replace(/(\p{Lu}\p{Ll}+) (?=\d+(?!\d*:))/gu, "$1\u00a0");
