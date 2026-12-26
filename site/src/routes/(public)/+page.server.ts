import { isDemo } from "#lib/build.ts";
import { photosOf } from "#lib/full/photos.server.ts";
import { homeParts } from "#lib/full/home.server.ts";
import { endingUrl } from "#lib/full/quests.server.ts";
import { endings } from "#lib/guide/content.ts";

export const load = () => ({
  parts: homeParts(),
  /** The rules are those of the Demo. */
  rules: isDemo ? photosOf("menu", "rules").scene : undefined,
  endings: Object.fromEntries(endings.map(({ id }) => [id, endingUrl(id)])),
});
