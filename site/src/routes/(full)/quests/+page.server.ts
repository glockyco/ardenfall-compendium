import { hasQuestPages } from "#lib/build.ts";
import { questShelves } from "#lib/full/quests.server.ts";

/** A guide to the only quest needs no list. */
export const prerender = hasQuestPages;

export const load = () => ({
  shelves: questShelves(),
  credit: "Pictures, icons and map are from the game.",
});
