import { isProtected } from "#lib/build.ts";
import { homeParts } from "#lib/full/home.server.ts";
import { endingUrl } from "#lib/full/quests.server.ts";
import { endings } from "#lib/guide/content.ts";

export const load = () => ({
  parts: homeParts(),
  /** The full compendium tells about the endings on its own page of the quest. */
  ...(isProtected
    ? { endings: Object.fromEntries(endings.map(({ id }) => [id, endingUrl(id)])) }
    : { endings: undefined }),
  credit:
    "The key art and most screenshots are from the studio's press kit and Steam page. The pictures of the harbor, the quest area, the people, the creatures and the items are pictures from the Demo, and the icons are the Demo's Steam achievements.",
});
