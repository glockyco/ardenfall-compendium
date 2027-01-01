import type { PlaceDocument, PlaceText } from "../publish/document.ts";
import type { Published } from "../publish/site.ts";
import type { CheckedGuides } from "./check.ts";
import { checkFacts } from "./facts.ts";
import { Names } from "./names.ts";
import { GuideError, parseText } from "./parse.ts";
import type { GuideSources } from "./sources.ts";

/** Reads what a player wants to know about a place and no list on its page can say, such as how to get up a tower. */
export function checkPlaces(
  texts: Readonly<Record<string, string>>,
  site: Published,
  sources: GuideSources,
): Pick<CheckedGuides, "problems" | "byHand" | "places" | "spoken"> {
  const problems: string[] = [];
  const byHand: string[] = [];
  const places = new Map<string, PlaceText>();
  const spoken = new Set<string>();
  const names = new Names(site, []);
  const known = new Map(site.places.documents.map((one) => [one.address, one]));
  for (const [file, text] of Object.entries(texts)) {
    const at = `places/${file}`;
    try {
      const guide = parseText(at, text);
      const address = file.replace(/\.md$/, "");
      if (known.get(address)?.name !== guide.name)
        throw new GuideError(at, 1, `no place with the name "${guide.name}" has this address`);
      for (const [name, page] of guide.names) if (page === "none") spoken.add(name);
      checkFacts(at, guide, sources, problems, byHand);
      const link = names.linker(guide);
      const about = guide.intro.map(link);
      const spoilers = guide.points.map(({ line, title, isFolded, passages }) => {
        if (title === null || !isFolded || !title.startsWith("Spoiler: "))
          throw new GuideError(at, line, 'a point here begins with "Spoiler: " and is folded');
        return { title, texts: passages.map(link) };
      });
      places.set(address, { about, spoilers });
    } catch (error) {
      const words = error instanceof Error ? error.message : String(error);
      problems.push(error instanceof GuideError ? words : `${at}: ${words}`);
    }
  }
  return { places, problems, byHand, spoken };
}

export const withAbout = (
  places: readonly PlaceDocument[],
  texts: ReadonlyMap<string, PlaceText>,
): PlaceDocument[] => places.map((one) => ({ ...one, ...texts.get(one.address) }));
