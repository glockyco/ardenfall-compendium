import { fewQuests, questShelves } from "#lib/full/quests.server.ts";

export const load = () => ({
  few: fewQuests(),
  shelves: questShelves(),
  credit: "Pictures, icons and map are from the game.",
});
