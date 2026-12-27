import { homeDoors, homeParts } from "#lib/full/home.server.ts";
import { endingUrl } from "#lib/full/quests.server.ts";
import { endings } from "#lib/guide/content.ts";

export const load = () => ({
  doors: homeDoors(),
  parts: homeParts(),
  endings: Object.fromEntries(endings.map(({ id }) => [id, endingUrl(id)])),
});
