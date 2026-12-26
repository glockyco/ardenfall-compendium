import { schools } from "#lib/full/spells.server.ts";

export const load = () => ({ schools: schools(), credit: "Icons are from the game." });
