import { firstSpells, schools } from "#lib/full/spells.server.ts";

export const load = () => ({ schools: schools(), first: firstSpells() });
