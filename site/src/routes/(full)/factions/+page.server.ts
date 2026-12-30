import { factionList } from "#lib/full/factions.server.ts";
import { opinions } from "#lib/full/opinion.server.ts";
import { onlyFaction } from "#lib/full/onefaction.server.ts";

export function load() {
  const only = onlyFaction();
  return only ? { only } : { all: { ...factionList([]), ...opinions() } };
}
