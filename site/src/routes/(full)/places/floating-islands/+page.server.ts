import { islandNames } from "#lib/full/islandnames.server.ts";
import { islandsPage } from "#lib/full/islands.server.ts";

export const load = () => islandsPage();
/** Only documents that name a floating island have the page. */
export const prerender = islandNames.length > 0;
