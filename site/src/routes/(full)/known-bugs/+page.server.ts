import { bugs, fixedBugs } from "#lib/full/bugs.server.ts";

export const load = () => ({ bugs, fixed: fixedBugs });
