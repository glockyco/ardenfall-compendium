import { withGuides } from "#lib/full/achievementlinks.server.ts";
import { achievementPage } from "#lib/full/achievements.server.ts";

export const entries = () => withGuides.map((address) => ({ address }));
export const load = ({ params: { address } }: { params: { address: string } }) =>
  achievementPage(address);
/** Only a game with a guide to a single achievement has such a page. */
export const prerender = withGuides.length > 0;
