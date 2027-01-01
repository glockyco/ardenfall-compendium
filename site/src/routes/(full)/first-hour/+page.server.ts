import { start, startPage } from "#lib/full/start.server.ts";

export const load = () => startPage();
/** Only a game whose start the documents tell of has the page. */
export const prerender = start !== undefined;
