import { factions } from "#lib/full/documents.server.ts";
import { factionAt } from "#lib/full/factions.server.ts";

/** The only faction has its page on the list. */
export const prerender = factions.size > 1;
export const entries = () => [...factions.keys()].map((address) => ({ address }));

export const load = ({ params: { address } }: { params: { address: string } }) => ({
  ...factionAt(address, "Depends on your choices."),
});
