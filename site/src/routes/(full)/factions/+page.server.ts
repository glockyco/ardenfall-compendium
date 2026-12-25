import { factionPage } from "#lib/full/factions.server.ts";

export const load = () => ({ ...factionPage(), credit: "Icons: from the game." });
