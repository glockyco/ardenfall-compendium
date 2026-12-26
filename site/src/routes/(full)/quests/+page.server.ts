import { fewQuests, questShelves } from "#lib/full/quests.server.ts";

export const load = () => ({
  few: fewQuests(),
  shelves: questShelves(),
});
