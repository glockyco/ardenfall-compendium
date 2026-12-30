import type { PersonDocument } from "../publish/document.ts";
import { pronounsOf } from "../publish/pronouns.ts";

/** What a written text can get wrong although every source of it holds. */
export interface Known {
  readonly people: readonly Pick<PersonDocument, "name" | "gender">[];
  /** The traits that a new character can choose. The game holds more of them. */
  readonly traits: readonly string[];
}

const PRONOUNS = new Map([
  ...["he", "him", "his", "himself"].map((word) => [word, "he"] as const),
  ...["she", "her", "hers", "herself"].map((word) => [word, "she"] as const),
]);

/** Someone by the whole name, and by each word of it that nobody else has, such as `Ada` for `Old Ada`. */
function calledOf(people: Known["people"]): Map<string, string | null> {
  const words = people.flatMap(({ name, gender }) => [...new Set(name.split(" "))].map((word) => ({ word, gender }))); // prettier-ignore
  const alone = [...Map.groupBy(words, ({ word }) => word).values()].filter(({ length }) => length === 1).flat(); // prettier-ignore
  return new Map([
    ...alone.map(({ word, gender }) => [word, gender] as const),
    ...people.map(({ name, gender }) => [name, gender] as const),
  ]);
}

/** The lines of a text that call someone by the wrong pronoun or name a trait that no player can have. */
export function slipsIn(file: string, text: string, { people, traits }: Known): string[] {
  const called = calledOf(people);
  // Of `Hunter Ann` and `Ann`, the longer one counts.
  const names = [...called.keys()].toSorted((a, b) => b.length - a.length).map((name) => RegExp.escape(name)); // prettier-ignore
  const person = new RegExp(`(?<!\\p{L})(?:${names.join("|")})(?!\\p{L})`, "gu");
  // The comments hold the words of the game, and so do the quotes. Their lines still count.
  const plain = text
    .replace(/<!--[\s\S]*?-->/g, (comment) => comment.replace(/[^\n]/g, ""))
    .replace(/"[^"\n]*"/g, '""');
  return plain.split("\n").flatMap((line, at) => {
    const where = `${file}, line ${at + 1}`;
    const unknown = [...line.matchAll(/\bthe (\p{Lu}\p{Ll}+) trait\b/gu)].flatMap(([, trait]) =>
      traits.includes(trait!) ? [] : [`${where}: a new character can't choose the trait ${trait}`],
    );
    const wrong = line.split(/(?<=[.!?:])\s+/).flatMap((sentence) => {
      const [first, ...others] = names.length === 0 ? [] : [...sentence.matchAll(person)];
      if (first === undefined || others.some(([name]) => name !== first[0])) return [];
      const said = [...sentence.matchAll(/\p{L}+/gu)].flatMap(({ 0: word, index }) => {
        const pronoun = PRONOUNS.get(word.toLowerCase());
        return pronoun ? [{ word, pronoun, index }] : [];
      });
      const own = pronounsOf(called.get(first[0]) ?? null);
      // A pronoun before the name is about somebody else, and then so can the others be.
      const isAbout = said.length > 0 && said.every(({ index }) => index > first.index);
      return own.isPlural || !isAbout || said.some(({ pronoun }) => pronoun === own.subject)
        ? []
        : [`${where}: "${said[0]!.word}" can't be ${first[0]}, whom the game calls "${own.object}"`]; // prettier-ignore
    });
    return [...unknown, ...wrong];
  });
}
