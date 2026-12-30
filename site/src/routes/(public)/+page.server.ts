import { homeEntries, homeGivers } from "#lib/full/home.server.ts";
import { labHome } from "#lib/full/lab.server.ts";
import { homeWorld } from "#lib/full/homeworld.server.ts";

export const load = () => ({
  ...homeEntries(),
  labHome: labHome(),
  givers: homeGivers(),
  world: homeWorld(),
});
