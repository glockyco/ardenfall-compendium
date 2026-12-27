import { listPath, told } from "#lib/full/achievementlinks.server.ts";
import { names, quests } from "#lib/full/documents.server.ts";
import { questAt } from "#lib/full/quests.server.ts";
import { guidePath } from "#lib/site.ts";

export const entries = () => [...quests.keys()].map((address) => ({ address }));

export const load = ({ params: { address } }: { params: { address: string } }) => ({
  ...questAt(address),
  names,
  /** Where the other achievements stand, for the quest whose endings are achievements. */
  achievements: told && `/quests/${address}` === guidePath ? listPath : null,
});
