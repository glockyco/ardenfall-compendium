import { questShelves } from "#lib/full/quests.server.ts";

export const load = () => ({
  shelves: questShelves(),
  credit: "Pictures, icons and map: from the game.",
});
