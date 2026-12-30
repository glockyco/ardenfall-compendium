import type { WordDocument } from "./document.ts";
import type { Published } from "./site.ts";
import { shownText } from "./text.ts";

/** Everything that people say and that books have. */
export const saidIn = ({ context, documents }: Published["items"]): string =>
  [
    ...context.stories.flatMap(({ graph }) =>
      graph.nodes.flatMap(({ lines, replies }) => [...lines, ...replies.map(({ text }) => text)]),
    ),
    ...documents.flatMap(({ versions }) =>
      versions.flatMap(({ unconfirmed, facts }) =>
        unconfirmed === null ? (facts.book?.pages ?? []) : [],
      ),
    ),
  ].join("\n");

/** The game says so behind a meaning, such as `(Karu Language)` or `(High Karu Dialect)`. */
const LANGUAGE = /\s*\(([^()]* (?:Language|Dialect))\)$/;

/**
 * The words that the game explains itself, as far as someone says them or a book has them. The export holds others of
 * places that a player can't reach yet.
 */
export function publishWords({ items, cast }: Pick<Published, "items" | "cast">): WordDocument[] {
  const said = saidIn(items);
  // "Hutsa" is a word and also what players call one person, but nobody has to look up a name.
  const people = new Set(cast.people.map(({ name }) => name));
  const words = new Map<string, { others: Set<string>; meanings: Set<string>; language: string | null }>(); // prettier-ignore
  for (const { spellings, definition, quest } of items.context.loaded.snapshot.loreTerms) {
    if (quest !== null) continue;
    const names = spellings.flatMap((one) => shownText(one.replaceAll("*", "")) ?? []);
    // The first spelling can be a slip of the pen that nobody says.
    const name = names.find((one) => isNamedIn(one, said));
    const text = shownText(definition);
    if (name === undefined || text === null || people.has(name)) continue;
    const others = names.filter((one) => one !== name);
    const word = words.get(name) ?? { others: new Set(), meanings: new Set(), language: null };
    word.meanings.add(text.replace(LANGUAGE, "").replace(/(?<=\p{L})$/u, "."));
    for (const other of others) word.others.add(other);
    words.set(name, { ...word, language: word.language ?? LANGUAGE.exec(text)?.[1] ?? null });
  }
  return [...words]
    .map(([name, { others, meanings, language }]) => ({
      name,
      others: [...others],
      meanings: [...meanings],
      language,
      group: null,
      quotes: [],
    })) // prettier-ignore
    .sort((a, b) => a.name.localeCompare(b.name, "en"));
}

/** As a whole word, so that "Via" isn't found in "Viasha" or "Kai" in "Kai-eja". */
export function isNamedIn(name: string, text: string): boolean {
  const words = name.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&");
  return new RegExp(`(?<![\\p{L}\\d-])${words}(?![\\p{L}\\d-])`, "u").test(text);
}
