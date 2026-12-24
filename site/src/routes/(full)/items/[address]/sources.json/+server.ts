import { itemAt, items } from "#lib/full/documents.server.ts";
import { best, confirmed } from "#lib/full/sources.ts";

export const prerender = true;

// Only for an item whose page leaves sources out.
export const entries = () =>
  [...items.values()]
    .filter(({ versions }) =>
      versions.some(({ sources }) => best(confirmed(sources)).length < sources.length),
    )
    .map(({ address }) => ({ address }));

export const GET = ({ params: { address } }: { params: { address: string } }) =>
  Response.json(itemAt(address).versions.map(({ sources }) => sources));
