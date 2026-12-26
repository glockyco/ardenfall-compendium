// Whom a spell with a highest level works on. The game names only the level, which nobody can compare with anyone.
import { isDemo } from "#lib/build.ts";
import { castUrl } from "./cast.server.ts";
import { creatures, people } from "./documents.server.ts";
import type { Piece } from "./links.ts";
import { onlyFirst } from "./named.server.ts";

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

/** As a sentence, for the texts of all versions of a spell. Null without a level, and where too many are above it. */
export function reachOf(texts: readonly string[]): Piece[] | null {
  const levels = [...new Set(texts.flatMap((text) => /up to Level (\d+)/i.exec(text)?.[1] ?? []).map(Number))].toSorted((a, b) => a - b); // prettier-ignore
  if (!isDemo || levels.length === 0 || above(levels[0]!).length > MOST) return null;
  const about = (level: number, isFirst: boolean): Piece[] => {
    const names = above(level);
    const start = levels.length === 1 ? "Strong enough for" : isFirst ? `Up to level ${level} it's strong enough for` : `, and up to level ${level} for`; // prettier-ignore
    return names.length === 0
      ? [{ text: `${start} everyone${isFirst ? " in the Demo" : ""}` }]
      : [{ text: `${start} everyone${isFirst ? " in the Demo" : ""} but ` }, ...listed(names)];
  };
  return [...onlyFirst(levels.flatMap((level, at) => about(level, at === 0)), new Set()), { text: "." }]; // prettier-ignore
}
