import { itemAt, items } from "#lib/full/documents.server.ts";
import { itemSpots } from "#lib/full/marks.server.ts";

export const prerender = true;
export const entries = () => [...items.keys()].map((address) => ({ address }));

/** Where to get one item. The map loads it when a reader looks for the item. */
export const GET = ({ params: { address } }: { params: { address: string } }) =>
  Response.json(itemSpots(itemAt(address)));
