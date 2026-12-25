import { names } from "#lib/full/documents.server.ts";
import { quests } from "#lib/full/questlinks.server.ts";
import { questAt } from "#lib/full/quests.server.ts";

export const entries = () => [...quests.keys()].map((address) => ({ address }));

/** `hooks.ts` marks the address that the guide of the public site has, too. */
export const load = ({ params: { address } }: { params: { address: string } }) => ({
  ...questAt(address.replace("~", "")),
  names,
  credit: "Pictures, icons and map: from the game.",
});
