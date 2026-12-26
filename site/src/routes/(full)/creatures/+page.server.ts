import { creatureShelves } from "#lib/full/castlists.server.ts";

export const load = () => ({
  shelves: creatureShelves(),
  credit: "Pictures and icons are from the game.",
});
