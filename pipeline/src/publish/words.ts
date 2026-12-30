import type { Graph } from "../../../contract/generated/snapshot.ts";
import type { WordDocument } from "./document.ts";
import type { Published } from "./site.ts";
import { shownText } from "./text.ts";

const linesOf = ({ nodes }: Graph): string[] =>
  nodes.flatMap(({ lines, replies }) => [...lines, ...replies.map(({ text }) => text)]);

/** Everything that people say whom a player can meet, and that books have. */
export const saidIn = ({ context, documents }: Published["items"]): string =>
  [
    ...context.stories.flatMap(({ graph }) => linesOf(graph)),
    ...documents.flatMap(({ versions }) =>
      versions.flatMap(({ unconfirmed, facts }) =>
        unconfirmed === null ? (facts.book?.pages ?? []) : [],
      ),
    ),
  ].join("\n");

/** The game says so behind a meaning, such as `(Karu Language)` or `(High Karu Dialect)`. */
const LANGUAGE = /\s*\(([^()]* (?:Language|Dialect))\)$/;

/**
 * The words that the game explains itself, as far as someone in the world says them or a book has them. A word stays
 * when the one who says it stands behind a wall, because its meaning is the same everywhere. The export also holds
 * words of places that the build leaves out.
 */
export function publishWords({ items, cast }: Pick<Published, "items" | "cast">): WordDocument[] {
  const { loaded, world } = items.context;
  const { cell } = loaded.rows;
  const said = [
    saidIn(items),
    ...loaded.snapshot.dialogues.flatMap(({ id, quest, graph }) =>
      loaded.rows.quest.get(quest?.id ?? "")?.disabled !== true &&
      world.chain.holders
        .get(id)
        ?.some(({ position }) => cell.get(position?.cell?.id ?? "")?.inBuild === true)
        ? linesOf(graph)
        : [],
    ),
  ].join("\n");
  // "Hutsa" is a word and also what players call one person, but nobody has to look up a name.
  const people = new Set(cast.people.map(({ name }) => name));
  const words = new Map<string, { others: Set<string>; meanings: Set<string>; language: string | null }>(); // prettier-ignore
  for (const { spellings, definition, quest } of loaded.snapshot.loreTerms) {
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
