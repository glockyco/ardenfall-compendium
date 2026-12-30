import { homeEntries, homeGivers } from "#lib/full/home.server.ts";
import { homeWorld } from "#lib/full/homeworld.server.ts";

export const load = () => ({ ...homeEntries(), givers: homeGivers(), world: homeWorld() });
