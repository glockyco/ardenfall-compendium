import { awardsOf } from "#lib/full/achievementlinks.server.ts";
import { names, quests } from "#lib/full/documents.server.ts";
import { questAt } from "#lib/full/quests.server.ts";

export const entries = () => [...quests.keys()].map((address) => ({ address }));

export const load = ({ params: { address } }: { params: { address: string } }) => ({
  ...questAt(address),
  names,
  awards: awardsOf(address),
});
