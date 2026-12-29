import { homeDoors, homeParts, homeQuests } from "#lib/full/home.server.ts";
import { homeWorld } from "#lib/full/homeworld.server.ts";

export const load = () => ({
  doors: homeDoors(),
  parts: homeParts(),
  quests: homeQuests(),
  world: homeWorld(),
});
