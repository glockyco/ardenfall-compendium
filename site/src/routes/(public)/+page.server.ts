import { homeParts } from "#lib/full/home.server.ts";

export const load = () => ({
  parts: homeParts(),
  credit:
    "The key art and most screenshots are from the studio's press kit and Steam page. The pictures of the harbor, the quest area, the people, the creatures and the items are pictures from the Demo, and the icons are the Demo's Steam achievements.",
});
