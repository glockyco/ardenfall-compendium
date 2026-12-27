import { told } from "#lib/full/achievementlinks.server.ts";
import { overview } from "#lib/full/achievements.server.ts";

export const load = overview;
/** Only a game about whose achievements someone has written has the page. */
export const prerender = told !== undefined;
