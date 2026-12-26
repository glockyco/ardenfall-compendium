import { factionList } from "#lib/full/factions.server.ts";

export const load = () => ({ ...factionList() });
