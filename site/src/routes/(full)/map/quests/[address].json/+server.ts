import { quests } from "#lib/full/documents.server.ts";
import { stepSpots } from "#lib/full/marks.server.ts";

export const prerender = true;
export const entries = () => [...quests.keys()].map((address) => ({ address }));

/** Where the steps of one quest are. The map loads it when a reader comes from its page. */
export const GET = ({ params: { address } }: { params: { address: string } }) =>
  Response.json(stepSpots(address));
