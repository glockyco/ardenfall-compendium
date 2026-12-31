import { factionList } from "#lib/full/factions.server.ts";
import { opinions } from "#lib/full/opinion.server.ts";

export const load = () => ({ ...factionList(), ...opinions() });
