import { faceOf, isCutout } from "./cast.server.ts";
import { quests } from "./documents.server.ts";
import { menuParts } from "./menu.server.ts";
import type { Photo } from "./photos.ts";

/** Some of those who start quests, chosen by eye. The first stands in front and the others beside them in turn. */
const GIVERS = ["chief-renhai", "shrinemaiden-norie", "master-of-the-herd", "khosh-qul-zesh", "eman-qul-rasharut"]; // prettier-ignore

/** Those chosen, and others who start quests in place of anyone the game no longer has. */
export function homeGivers(): Photo[] {
  const starting = new Set(
    [...quests.values()].flatMap(({ starts }) =>
      starts.flatMap(({ page }) => (page?.kind === "person" ? page.address : [])),
    ),
  );
  const chosen = GIVERS.filter((address) => starting.has(address));
  const photos = [...new Set([...chosen, ...starting])].flatMap((address) =>
    isCutout("person", address) ? (faceOf("person", address) ?? []) : [],
  );
  if (photos.length === 0) throw new Error("home has no picture of anyone who starts a quest");
  return photos.slice(0, GIVERS.length);
}

/** The pages that fewer visitors look for than quests, the map and items, in their order on home. */
const SMALL = ["/game-mechanics", "/character", "/spells", "/people", "/creatures", "/factions"];

/** What home takes from the menu, so that a page has the same name and picture in both. */
export function homeEntries() {
  const { groups } = menuParts();
  const all = groups.flatMap(({ entries }) => entries);
  return {
    kinds: groups.find(({ id }) => id === "items")!.entries.filter(({ href }) => href !== "/items"),
    doors: SMALL.flatMap((href) => all.find((entry) => entry.href === href) ?? []),
  };
}
