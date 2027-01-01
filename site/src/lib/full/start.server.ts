import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { WrittenDocument } from "../../../../pipeline/src/publish/document.ts";
import { firstHourPath } from "../site.ts";
import { documentsFolder, names } from "./documents.server.ts";
import { piecesOf } from "./guidetext.server.ts";
import { guideOf, photoAt } from "./questguides.server.ts";
import { rulesPage } from "./gamerules.server.ts";
import { ruleUrl } from "./statlinks.ts";

const file = join(documentsFolder, "start.json");
/** The walkthrough of the start of the game. Documents without its text have none. */
export const start = existsSync(file)
  ? (JSON.parse(readFileSync(file, "utf8")) as WrittenDocument)
  : undefined;

/** What the search reads as if it were a quest without a journal. */
export const startGuide = start && { address: "first-hour", name: start.name, leadsTo: [], steps: [], guide: start.guide }; // prettier-ignore

/** The page for a new player, for a link to it. */
export const startLink = start && { name: start.name, href: firstHourPath };
export type StartLink = NonNullable<typeof startLink>;

/** The same on the pages of the places that the introduction names, because the way leads through them. */
const onTheWay = new Set(
  start?.guide.intro.flatMap(({ links }) => links.flatMap(({ place }) => place?.address ?? [])),
);
export const startAt = (place: string): StartLink | undefined =>
  onTheWay.has(place) ? startLink : undefined;

/** The rules that a player meets on this way, in the order of the page about them. */
const RULES: ReadonlySet<string> = new Set([
  "saving",
  "healing",
  "levels",
  "fighting",
  "spells",
  "lockpicking",
]);

/** The picture at the top, which the text chooses. */
export const startScene = () =>
  start?.guide.banner ? photoAt("first-hour", start.guide.banner) : undefined;

export function startPage() {
  if (!start || !startGuide) throw new Error("the documents hold no way through the first hour");
  const { intro } = start.guide;
  const scene = startScene();
  const { ground, steps, insides, problems } = guideOf(startGuide, scene)!;
  return {
    name: start.name,
    scene,
    intro: intro.map(piecesOf),
    way: { ground, steps, insides, problems },
    rules: rulesPage.topics
      .filter(({ id }) => RULES.has(id))
      .map(({ id, title }) => ({ href: ruleUrl(id), title })),
    names,
  };
}
