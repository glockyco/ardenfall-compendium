import { names, spells } from "#lib/full/documents.server.ts";
import { spellAt } from "#lib/full/spells.server.ts";

export const entries = () => [...spells.keys()].map((address) => ({ address }));

export const load = ({ params: { address } }: { params: { address: string } }) => ({
  ...spellAt(address),
  names,
  credit: "Pictures, icons and map are from the game.",
});
