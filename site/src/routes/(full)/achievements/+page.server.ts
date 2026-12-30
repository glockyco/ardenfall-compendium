import { told } from "#lib/full/achievementlinks.server.ts";
import { awards, overview } from "#lib/full/achievements.server.ts";
import { isDemo } from "#lib/build.ts";

export const load = () => ({
  demo: isDemo ? overview() : null,
  full: isDemo ? null : awards(),
});
/** Only a game about whose achievements someone has written has the page. */
export const prerender = told !== undefined;
