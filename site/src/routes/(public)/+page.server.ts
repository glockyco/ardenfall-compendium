import { homeGivers, homeQuests } from "#lib/full/home.server.ts";
import { homeWorld } from "#lib/full/homeworld.server.ts";

export const load = () => ({ regions: homeQuests(), givers: homeGivers(), world: homeWorld() });
