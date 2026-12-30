import type { LayoutServerLoadEvent } from "./$types";
import { labMenu } from "#lib/full/lab.server.ts";
import { menuParts } from "#lib/full/menu.server.ts";
import { previewOf } from "#lib/full/previews.server.ts";

const menu = menuParts();
const lab = labMenu();
/**
 * Every page is built with its own picture, so a browser never has to ask for it. Without `untrack`, a new address on
 * the map would make it fetch data that the site doesn't publish.
 */
export const load = ({ url, untrack }: LayoutServerLoadEvent) => ({
  menu,
  lab,
  preview: previewOf(untrack(() => url.pathname)),
});
