import { faceOf, isCutout } from "./cast.server.ts";
import { quests } from "./documents.server.ts";
import type { Photo } from "./photos.ts";
import { questRegions } from "./questlist.server.ts";

/** Some of those who start quests, chosen by eye. The first stands in front of the others. */
const GIVERS = ["chief-renhai", "shrinemaiden-norie", "master-of-the-herd"];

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

/** The regions from the start of the game outward, each with the addresses of its quests, which the reader can tick. */
export const homeQuests = () =>
  questRegions().map(({ id, name, quests }) => ({ id, name, quests: quests.map(({ id }) => id) }));
