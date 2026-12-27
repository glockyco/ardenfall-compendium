// Whom a spell with a highest level works on. The game names only the level, which nobody can compare with anyone.
import { isDemo } from "#lib/build.ts";
import { castUrl } from "./cast.server.ts";
import { creatures, people } from "./documents.server.ts";
import type { Piece } from "./links.ts";
import { onlyFirst } from "./named.server.ts";
import { and } from "./words.ts";

/** More names than that say less than the level. */
const MOST = 4;

/** Everyone whom a player can meet at a higher level. */
function above(level: number): Piece[] {
  return [...people.values(), ...creatures.values()]
    .filter(({ unconfirmed, forms }) => !unconfirmed && forms.some((form) => form.level > level))
    .map(({ kind, name, address }) => {
      const href = castUrl({ kind, name, address });
      return { text: kind === "creature" ? `the ${name}` : name, ...(href ? { href } : {}) };
    });
}
const listed = (names: readonly Piece[]): Piece[] =>
  names.flatMap((piece, at) => [
    ...(at > 0 ? [{ text: at === names.length - 1 ? " and " : ", " }] : []),
    piece,
  ]);

/** One strength of a spell or an item, with what it says of its effect. */
export interface Reaching {
  readonly name: string;
  readonly texts: readonly string[];
}
const titled = (name: string) => (/^(?:Potion|Scroll|Slate|Stave) /.test(name) ? `the ${name}` : name); // prettier-ignore
/** So many strengths stand by name. */
const NAMED = 3;

/** As sentences, one for each level that a strength reaches. Null without a level, and where too many are above it. */
export function reachOf(all: readonly Reaching[]): Piece[] | null {
  const levelIn = (texts: readonly string[]) => texts.flatMap((text) => /up to Level (\d+)/i.exec(text)?.[1] ?? []).map(Number)[0]; // prettier-ignore
  const reached = all.flatMap(({ name, texts }) => {
    const level = levelIn(texts);
    return level === undefined ? [] : [{ name, level }];
  });
  const levels = [...Map.groupBy(reached, ({ level }) => level)].toSorted(([a], [b]) => a - b);
  if (!isDemo || levels.length === 0 || above(levels[0]![0]).length > MOST) return null;
  const pieces = levels.flatMap(([level, own], at): Piece[] => {
    const exceptions = above(level);
    const names = [...new Set(own.map(({ name }) => titled(name)))];
    const who = names.length > NAMED ? `the versions up to level ${level}` : and(names);
    const works = levels.length === 1 ? "Works" : `${who.charAt(0).toUpperCase()}${who.slice(1)} ${names.length > 1 ? "work" : "works"}`; // prettier-ignore
    const start = `${at > 0 ? " " : ""}${works} on everyone${at === 0 ? " in the Demo" : ""}`;
    return exceptions.length === 0
      ? [{ text: `${start}.` }]
      : [{ text: `${start} except ` }, ...listed(exceptions), { text: "." }];
  });
  return onlyFirst(pieces, new Set());
}
