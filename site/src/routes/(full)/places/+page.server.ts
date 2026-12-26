import { placeShelves } from "#lib/full/placelist.server.ts";

export const load = () => ({
  shelves: placeShelves(),
  credit: "Pictures are from the game.",
});
