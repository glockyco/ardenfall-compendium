import type {
  EnchantmentDocument,
  Group,
  Quotation,
  SaidFact,
  WordDocument,
} from "../publish/document.ts";
import type { Published } from "../publish/site.ts";
import { slug } from "../publish/text.ts";
import type { CheckedGuides } from "./check.ts";
import { checkFacts, plain } from "./facts.ts";
import { type Guide, GuideError, type GuideItem, parseGuide } from "./parse.ts";
import type { GuideSources } from "./sources.ts";

// A list of a folder sorts things of the export into groups with a heading of ours, such as `Greetings`. The game knows
// no such groups. A thing that nobody has sorted stops the publication, so an update can't lose one.

/** The file with the list, in the folder of its kind. */
export const LIST = "list.md";

type Checked<T> = Pick<CheckedGuides, "problems" | "byHand"> & { readonly documents: readonly T[] };

/** The points below the headings, each with its group. A name stands in one group only. */
function sorted(at: string, { list }: Guide): Map<string, { group: Group; item: GuideItem }> {
  const found = new Map<string, { group: Group; item: GuideItem }>();
  for (const { title, id, line, items } of list?.items ?? []) {
    if (title === null || items.length === 0)
      throw new GuideError(at, line, "a group needs a heading and something below it");
    const group = { id: id ?? slug(title), title };
    for (const item of items) {
      if (item.title === null) throw new GuideError(at, item.line, "this needs a name");
      if (found.has(item.title))
        throw new GuideError(at, item.line, `"${item.title}" stands in two groups`);
      found.set(item.title, { group, item });
    }
  }
  return found;
}

/** Puts the documents into the order and the groups of a list. */
function checkList<T extends { readonly name: string }>(
  { folder, what }: { folder: string; what: string },
  text: string | undefined,
  known: readonly T[],
  sources: GuideSources,
  /** Fills in what the point says besides the name. */
  tell: (document: T, group: Group, item: GuideItem, at: string) => T,
): Checked<T> {
  if (text === undefined) return { documents: known, problems: [], byHand: [] };
  const at = `${folder}/${LIST}`;
  const problems: string[] = [];
  const byHand: string[] = [];
  try {
    const guide = parseGuide(at, text);
    checkFacts(at, guide, sources, problems, byHand);
    const places = sorted(at, guide);
    const own = Map.groupBy(known, ({ name }) => name);
    for (const name of own.keys())
      if (!places.has(name)) problems.push(`${at}: no group has the ${what} "${name}"`);
    const documents = [...places].flatMap(([name, { group, item }]) => {
      const same = own.get(name);
      if (same === undefined) problems.push(`${at}, line ${item.line}: the pages have no ${what} "${name}"`); // prettier-ignore
      return (same ?? []).map((one) => tell(one, group, item, at));
    });
    return { documents, problems, byHand };
  } catch (error) {
    if (!(error instanceof GuideError)) throw error;
    return { documents: known, problems: [...problems, error.message], byHand };
  }
}

/** The words of the world, each with one meaning and with a line in which someone says it. */
export const checkWords = (
  text: string | undefined,
  { words }: Published,
  sources: GuideSources,
  said: (at: string, passage: GuideItem["passages"][number]) => SaidFact,
): Checked<WordDocument> =>
  checkList({ folder: "words", what: "word" }, text, words, sources, (word, group, item, at) => {
    // The game explains some words twice. The list names the meaning that says more.
    const chosen = item.facts.flatMap(({ where, value }) => (where === `word ${word.name}` ? [plain(value)] : [])); // prettier-ignore
    const meanings = word.meanings.filter((one) => chosen.length === 0 || chosen.includes(plain(one))); // prettier-ignore
    if (meanings.length === 0)
      throw new GuideError(at, item.line, `the game explains "${word.name}" in other words`);
    return { ...word, meanings, group, quotes: item.passages.map((passage) => quoted(at, passage, said)) }; // prettier-ignore
  });

/** A line of the game. It has to be the same as in its source, because the page puts it into quotation marks. */
function quoted(
  at: string,
  passage: GuideItem["passages"][number],
  said: (at: string, passage: GuideItem["passages"][number]) => SaidFact,
): Quotation {
  if (!passage.facts.some(({ value }) => value === passage.text))
    throw new GuideError(at, passage.facts[0]?.line ?? 1, `no source has these words: ${passage.text}`); // prettier-ignore
  const { people, books } = said(at, passage);
  return { text: passage.text, people, books };
}

/** The enchantments by what they do for a player. */
export const checkEnchantments = (
  text: string | undefined,
  { enchantments }: Published,
  sources: GuideSources,
): Checked<EnchantmentDocument> =>
  checkList({ folder: "enchantments", what: "enchantment" }, text, enchantments, sources, (one, group) => ({ ...one, group })); // prettier-ignore
