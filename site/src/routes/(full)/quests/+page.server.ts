import { names } from "#lib/full/documents.server.ts";
import { lostBesides, lostOf, questRegions } from "#lib/full/questlist.server.ts";
import { startLink } from "#lib/full/start.server.ts";

export const load = () => ({
  regions: questRegions(),
  lost: lostOf(),
  besides: lostBesides(),
  names,
  start: startLink,
});
