import { join } from "node:path";
import { openExport } from "../../../pipeline/src/open";
import { publishSite } from "../../../pipeline/src/publish/site";
import { fitPlays, readPlays } from "../../../pipeline/src/reach/plays";
import type { BuildIdentity } from "../../../pipeline/src/snapshot/identity";
import type { Audience } from "../../../pipeline/src/reach/reach";
import type { PlayableRace } from "../../../contract/generated/snapshot";
import type { Subject } from "./models";

/** What the website would say about a snapshot. */
export async function siteOf(snapshot: string, plays: string, audience: Audience) {
  const { loaded } = await openExport(snapshot);
  const site = publishSite(loaded, audience, fitPlays(loaded, await readPlays(plays)));
  return { build: loaded.snapshot.build, races: loaded.snapshot.playableRaces, site };
}

/** How many faces to choose from for a man and a woman of each playable race. */
const FACES = 6;

/** Men and women of the playable races in the clothes of the start. `CreatedLook.cs` reads the ids. */
export function createdOf(races: readonly Pick<PlayableRace, "id" | "name">[]): Subject[] {
  return races.flatMap(({ id, name }) =>
    (["female", "male"] as const).flatMap((gender) =>
      Array.from({ length: FACES }, (_, at) => ({
        kind: "race" as const,
        id: `${id}.${gender}.${at + 1}`,
        name: `${name} ${gender === "female" ? "woman" : "man"} ${at + 1}`,
        level: 1,
        bust: true,
        book: false,
        pages: [],
      })),
    ),
  );
}

/** Everyone and everything with a page, with each look that the page can mean, and faces for the playable races. */
export async function subjectsOf(
  snapshot: string,
  plays: string,
  audience: Audience,
): Promise<{ build: BuildIdentity; subjects: Subject[] }> {
  const { build, races, site } = await siteOf(snapshot, plays, audience);
  const found = new Map<string, Subject>();
  for (const { link, appearances } of site.items.context.cast.pages) {
    for (const { figure, level } of appearances) {
      const { origin, characterId } = figure;
      // Only someone placed in the world has a face and an outfit of their own.
      const [kind, id] =
        origin.kind === "person"
          ? (["person", origin.id] as const)
          : (["character", characterId] as const);
      const page = `${link.kind}/${link.address}`;
      const known = found.get(join(kind, id));
      if (known === undefined)
        found.set(join(kind, id), {
          kind,
          id,
          name: link.name,
          level,
          bust: link.kind === "person",
          book: false,
          pages: [page],
        });
      else if (!known.pages.includes(page)) known.pages = [...known.pages, page];
    }
  }
  for (const [id, { document, version }] of site.items.pageOf) {
    found.set(join("item", id), {
      kind: "item",
      id,
      name: version.name,
      level: 1,
      bust: false,
      book: version.facts.book !== null,
      pages: [`item/${document.address}`],
    });
  }
  return { build, subjects: [...found.values(), ...createdOf(races)] };
}
