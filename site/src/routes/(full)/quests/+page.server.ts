import { names } from "#lib/full/documents.server.ts";
import { questRegions } from "#lib/full/questlist.server.ts";

export const load = () => ({ regions: questRegions(), names });
