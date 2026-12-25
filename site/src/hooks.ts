import type { Reroute } from "@sveltejs/kit/hooks";
import { isProtected } from "#lib/build.ts";
import { guidePath } from "#lib/site.ts";

/**
 * The written guide tells of the Demo, so the full compendium shows the page of the quest from its own
 * documents at the same address. The load function of that page takes the mark off again.
 */
export const reroute: Reroute = ({ url }) =>
  isProtected && url.pathname === guidePath ? guidePath.replace(/\/(?=[^/]*$)/, "/~") : undefined;
