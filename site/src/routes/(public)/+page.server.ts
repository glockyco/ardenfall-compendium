import { isDemo } from "#lib/build.ts";
import { homeGuide, homeMap, homeParts, homeQuests } from "#lib/full/home.server.ts";
import { endingUrl } from "#lib/full/quests.server.ts";
import { endings } from "#lib/guide/content.ts";

export const load = () => ({
  guide: isDemo ? homeGuide() : undefined,
  quests: homeQuests(),
  map: homeMap(),
  parts: homeParts(),
  endings: Object.fromEntries(endings.map(({ id }) => [id, endingUrl(id)])),
});
