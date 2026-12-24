import { itemAt, items } from "#lib/full/documents.server.ts";
import { itemRows } from "#lib/full/marks.server.ts";

export const prerender = true;
export const entries = () => [...items.keys()].map((address) => ({ address }));

/** Where to get one item. The map loads it when a reader looks for the item. */
export const GET = ({ params: { address } }: { params: { address: string } }) =>
  Response.json({ name: itemAt(address).name, rows: itemRows(itemAt(address)) });
