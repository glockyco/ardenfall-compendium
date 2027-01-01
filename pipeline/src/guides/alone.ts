import type { WrittenDocument } from "../publish/document.ts";
import { isFloating } from "../publish/at-place.ts";
import type { Published } from "../publish/site.ts";
import type { CheckedGuides } from "./check.ts";
import { checkFacts } from "./facts.ts";
import { Names } from "./names.ts";
import { GuideError, parseGuide } from "./parse.ts";
import type { GuideSources } from "./sources.ts";
import { tellGuide } from "./tell.ts";

type Texts = Readonly<Record<string, string>>;
type Checked = Pick<CheckedGuides, "problems" | "byHand" | "spoken"> & {
  readonly document: WrittenDocument | null;
};

/** Reads the only text of a folder, which has the form of a walkthrough and belongs to no quest. */
function checkAlone(
  folder: string,
  only: string,
  texts: Texts,
  site: Published,
  sources: GuideSources,
): Checked {
  const problems: string[] = [];
  const byHand: string[] = [];
  const spoken = new Set<string>();
  let document: WrittenDocument | null = null;
  for (const [file, text] of Object.entries(texts)) {
    const at = `${folder}/${file}`;
    if (file !== only) {
      problems.push(`${at}: the site shows only ${only}`);
      continue;
    }
    try {
      const guide = parseGuide(at, text);
      for (const [name, page] of guide.names) if (page === "none") spoken.add(name);
      checkFacts(at, guide, sources, problems, byHand);
      document = {
        name: guide.name,
        guide: tellGuide(at, guide, new Names(site, []), sources, []),
      };
    } catch (error) {
      const words = error instanceof Error ? error.message : String(error);
      problems.push(error instanceof GuideError ? words : `${at}: ${words}`);
    }
  }
  return { document, problems, byHand, spoken };
}

/** Reads the walkthrough of the start of the game. */
export const checkStart = (texts: Texts, site: Published, sources: GuideSources): Checked =>
  checkAlone("start", "first-hour.md", texts, site, sources);

/**
 * Reads how a player gets up to the floating islands. Each step has the name of an island, because the site says of
 * every other island that nobody knows a way.
 */
export function checkIslands(texts: Texts, site: Published, sources: GuideSources): Checked {
  const told = checkAlone("islands", "floating-islands.md", texts, site, sources);
  const known = new Set(
    site.places.documents
      .flatMap(({ people, creatures, containers, finds, plants }) => [
        ...people,
        ...creatures,
        ...containers,
        ...finds,
        ...plants,
      ]) // prettier-ignore
      .flatMap(({ where }) => (where !== null && isFloating(where) ? [where] : [])),
  );
  const unknown = (told.document?.guide.steps ?? []).flatMap(({ title }) =>
    known.has(title?.text ?? "")
      ? []
      : [`islands/floating-islands.md: the game has no "${title?.text}"`],
  );
  return { ...told, problems: [...told.problems, ...unknown] };
}
