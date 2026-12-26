import { peopleShelves } from "#lib/full/castlists.server.ts";

export const load = () => ({
  shelves: peopleShelves(),
});
