import { awardsOf } from "#lib/full/achievementlinks.server.ts";
import { quests } from "#lib/full/documents.server.ts";
import { neighboursOf } from "#lib/full/questlist.server.ts";
import { namesFor, questAt } from "#lib/full/quests.server.ts";

export const entries = () => [...quests.keys()].map((address) => ({ address }));

export const load = ({ params: { address } }: { params: { address: string } }) => ({
  ...questAt(address),
  names: namesFor(address),
  awards: awardsOf(address),
  near: neighboursOf(address),
});
