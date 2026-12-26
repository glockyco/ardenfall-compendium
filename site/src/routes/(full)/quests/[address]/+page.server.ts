import { hasQuestPages } from "#lib/build.ts";
import { names } from "#lib/full/documents.server.ts";
import { quests } from "#lib/full/questlinks.server.ts";
import { questAt } from "#lib/full/quests.server.ts";

export const prerender = hasQuestPages;
export const entries = () => [...quests.keys()].map((address) => ({ address }));

export const load = ({ params: { address } }: { params: { address: string } }) => ({
  ...questAt(address),
  names,
  credit: "Pictures, icons and map are from the game.",
});
