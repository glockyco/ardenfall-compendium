import { factions } from "#lib/full/documents.server.ts";
import { factionAt } from "#lib/full/factions.server.ts";

export const entries = () => [...factions.keys()].map((address) => ({ address }));

export const load = ({ params: { address } }: { params: { address: string } }) => ({
  ...factionAt(address),
  credit: "Pictures and icons are from the game.",
});
