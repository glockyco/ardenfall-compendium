import { told, withGuides } from "#lib/full/achievementlinks.server.ts";
import { achievementPage } from "#lib/full/achievements.server.ts";

export const entries = () => withGuides.map((address) => ({ address }));
export const load = ({ params: { address } }: { params: { address: string } }) =>
  achievementPage(address);
/** Only a game about whose achievements someone has written has the page. */
export const prerender = told !== undefined;
