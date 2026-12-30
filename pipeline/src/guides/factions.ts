import type { FactionDocument, SaidFact } from "../publish/document.ts";
import type { Published } from "../publish/site.ts";
import type { CheckedGuides } from "./check.ts";
import { checkFacts } from "./facts.ts";
import { Names } from "./names.ts";
import { type Guide, GuideError, parseText } from "./parse.ts";
import type { GuideSources } from "./sources.ts";

/**
 * Reads a few sentences about each faction. A comment with the page of a person or a book tells the reader whose words
 * they are, so the page can name them beside the sentence.
 */
export function checkFactions(
  texts: Readonly<Record<string, string>>,
  site: Published,
  sources: GuideSources,
): Pick<CheckedGuides, "problems" | "byHand" | "spoken"> & {
  /** By the address of the faction. */
  readonly factions: ReadonlyMap<string, readonly SaidFact[]>;
} {
  // prettier-ignore
  const problems: string[] = [];
  const byHand: string[] = [];
  const spoken = new Set<string>();
  const factions = new Map<string, readonly SaidFact[]>();
  const names = new Names(site, []);
  const known = new Map(site.factions.factions.map((one) => [one.address, one]));
  for (const [file, text] of Object.entries(texts)) {
    const at = `factions/${file}`;
    try {
      const guide = parseText(at, text);
      const address = file.replace(/\.md$/, "");
      if (known.get(address)?.name !== guide.name)
        throw new GuideError(at, 1, `no faction with the name "${guide.name}" has this address`);
      for (const [name, page] of guide.names) if (page === "none") spoken.add(name);
      checkFacts(at, guide, sources, problems, byHand);
      factions.set(address, saidIn(at, guide, names, site));
    } catch (error) {
      const words = error instanceof Error ? error.message : String(error);
      problems.push(error instanceof GuideError ? words : `${at}: ${words}`);
    }
  }
  return { factions, problems, byHand, spoken };
}

function saidIn(at: string, guide: Guide, names: Names, site: Published): SaidFact[] {
  const link = names.linker(guide);
  return guide.intro.map((passage) => {
    const pages = passage.facts.flatMap(({ where }) => /^page (.+)$/.exec(where ?? "")?.[1] ?? []);
    const people = site.cast.people
      .filter(({ address }) => pages.includes(`people/${address}`))
      .map(({ kind, name, address }) => ({ kind, name, address }));
    const books = site.items.documents
      .filter(({ address }) => pages.includes(`items/${address}`))
      .map(({ name, address }) => ({ name, address }));
    const isWord = passage.facts.some(({ where }) => where?.startsWith("word ") === true);
    if (people.length + books.length === 0 && !isWord)
      throw new GuideError(at, passage.facts[0]?.line ?? 1, `nothing says who tells it: ${passage.text}`); // prettier-ignore
    return { text: link(passage), people, books, isWord };
  });
}

export const withSaid = (
  factions: readonly FactionDocument[],
  said: ReadonlyMap<string, readonly SaidFact[]>,
): FactionDocument[] => factions.map((one) => ({ ...one, about: said.get(one.address) ?? [] }));
