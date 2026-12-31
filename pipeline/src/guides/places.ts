import type { PlaceDocument } from "../publish/document.ts";
import type { Published } from "../publish/site.ts";
import type { CheckedGuides } from "./check.ts";
import { checkFacts } from "./facts.ts";
import { GuideError, parseText } from "./parse.ts";
import type { GuideSources } from "./sources.ts";

/** Reads what a player sees at a place and no list on its page can say, such as a dome over ruins. */
export function checkPlaces(
  texts: Readonly<Record<string, string>>,
  site: Published,
  sources: GuideSources,
): Pick<CheckedGuides, "problems" | "byHand" | "places"> {
  const problems: string[] = [];
  const byHand: string[] = [];
  const places = new Map<string, string>();
  const known = new Map(site.places.documents.map((one) => [one.address, one]));
  for (const [file, text] of Object.entries(texts)) {
    const at = `places/${file}`;
    try {
      const guide = parseText(at, text);
      const address = file.replace(/\.md$/, "");
      if (known.get(address)?.name !== guide.name)
        throw new GuideError(at, 1, `no place with the name "${guide.name}" has this address`);
      checkFacts(at, guide, sources, problems, byHand);
      places.set(address, guide.intro.map((passage) => passage.text).join(" "));
    } catch (error) {
      const words = error instanceof Error ? error.message : String(error);
      problems.push(error instanceof GuideError ? words : `${at}: ${words}`);
    }
  }
  return { places, problems, byHand };
}

export const withSights = (
  places: readonly PlaceDocument[],
  sights: ReadonlyMap<string, string>,
): PlaceDocument[] =>
  places.map((one) => {
    const sight = sights.get(one.address);
    return sight === undefined
      ? one
      : { ...one, opening: one.opening === null ? sight : `${one.opening} ${sight}` };
  });
