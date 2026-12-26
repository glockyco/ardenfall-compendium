import type { Reroute } from "@sveltejs/kit/hooks";
import { hasQuestPages } from "#lib/build.ts";
import { guidePath } from "#lib/site.ts";

/**
 * The written guide tells of the Demo. With pages of the quests, the one from the documents stands at the
 * same address. The load function of that page takes the mark off again.
 */
export const reroute: Reroute = ({ url }) =>
  hasQuestPages && url.pathname === guidePath ? guidePath.replace(/\/(?=[^/]*$)/, "/~") : undefined;
