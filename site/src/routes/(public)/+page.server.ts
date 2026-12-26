import { hasQuestPages } from "#lib/build.ts";
import { homeParts } from "#lib/full/home.server.ts";
import { endingUrl } from "#lib/full/quests.server.ts";
import { endings } from "#lib/guide/content.ts";

export const load = () => ({
  parts: homeParts(),
  /** With pages of the quests, the endings stand on the page of theirs. */
  ...(hasQuestPages
    ? { endings: Object.fromEntries(endings.map(({ id }) => [id, endingUrl(id)])) }
    : { endings: undefined }),
  credit:
    "The key art and most screenshots are from the studio's press kit and Steam page. The pictures of the harbor, the quest area, the people, the creatures and the items are pictures from the Demo, and the icons are the Demo's Steam achievements.",
});
