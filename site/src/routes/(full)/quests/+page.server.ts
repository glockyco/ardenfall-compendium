import { names } from "#lib/full/documents.server.ts";
import { lostOf, questRegions } from "#lib/full/questlist.server.ts";

export const load = () => ({ regions: questRegions(), lost: lostOf(), names });
