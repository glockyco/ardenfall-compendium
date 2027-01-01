import type { StartDocument } from "../publish/document.ts";
import type { Published } from "../publish/site.ts";
import type { CheckedGuides } from "./check.ts";
import { checkFacts } from "./facts.ts";
import { Names } from "./names.ts";
import { GuideError, parseGuide } from "./parse.ts";
import type { GuideSources } from "./sources.ts";
import { tellGuide } from "./tell.ts";

/** The only text of its folder, because the game has one beginning. */
const FILE = "first-hour.md";

/** Reads the walkthrough of the start of the game, which belongs to no quest. */
export function checkStart(
  texts: Readonly<Record<string, string>>,
  site: Published,
  sources: GuideSources,
): Pick<CheckedGuides, "problems" | "byHand" | "spoken" | "start"> {
  const problems: string[] = [];
  const byHand: string[] = [];
  const spoken = new Set<string>();
  let start: StartDocument | null = null;
  for (const [file, text] of Object.entries(texts)) {
    const at = `start/${file}`;
    if (file !== FILE) {
      problems.push(`${at}: the site shows only ${FILE}`);
      continue;
    }
    try {
      const guide = parseGuide(at, text);
      for (const [name, page] of guide.names) if (page === "none") spoken.add(name);
      checkFacts(at, guide, sources, problems, byHand);
      start = { name: guide.name, guide: tellGuide(at, guide, new Names(site, []), sources, []) };
    } catch (error) {
      const words = error instanceof Error ? error.message : String(error);
      problems.push(error instanceof GuideError ? words : `${at}: ${words}`);
    }
  }
  return { start, problems, byHand, spoken };
}
