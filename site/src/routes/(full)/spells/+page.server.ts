import { isDemo } from "#lib/build.ts";
import { firstSpells, schools } from "#lib/full/spells.server.ts";

// The full game has too many for a first choice.
export const load = () => ({ schools: schools(), first: isDemo ? firstSpells() : [] });
