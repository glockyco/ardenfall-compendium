import { factionList } from "#lib/full/factions.server.ts";

export const load = () => ({ ...factionList(), credit: "Pictures and icons are from the game." });
