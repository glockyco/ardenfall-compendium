import { creatureAt } from "#lib/full/creatures.server.ts";
import { loreOf, storyOf } from "#lib/full/lore.server.ts";
import { callersOf } from "#lib/full/spells.server.ts";
import { creatures, names } from "#lib/full/documents.server.ts";

export const entries = () => [...creatures.keys()].map((address) => ({ address }));

export const load = ({ params: { address } }: { params: { address: string } }) => ({
  ...creatureAt(address),
  lore: loreOf(`/creatures/${address}`),
  story: storyOf(`/creatures/${address}`),
  /** The spells that call it to the side of a player. */
  callers: callersOf(address),
  names,
});
