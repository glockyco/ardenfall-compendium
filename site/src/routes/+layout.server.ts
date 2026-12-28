import type { LayoutServerLoadEvent } from "./$types";
import { menuParts } from "#lib/full/menu.server.ts";
import { previewOf } from "#lib/full/previews.server.ts";

const menu = menuParts();
/**
 * Every page is built with its own picture, so a browser never has to ask for it. Without `untrack`, a new address on
 * the map would make it fetch data that the site doesn't publish.
 */
export const load = ({ url, untrack }: LayoutServerLoadEvent) => ({
  menu,
  preview: previewOf(untrack(() => url.pathname)),
});
