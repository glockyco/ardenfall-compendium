import { peopleShelves } from "#lib/full/castlists.server.ts";

export const load = () => ({
  shelves: peopleShelves(),
  credit: "Pictures and icons are from the game.",
});
