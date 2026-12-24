import { kinds } from "#lib/full/kinds.ts";
import { listingOf } from "#lib/full/lists.server.ts";

export const entries = () => kinds.map(({ id }) => ({ kind: id }));

export function load({ params }: { params: { kind: string } }) {
  const kind = kinds.find(({ id }) => id === params.kind);
  if (!kind) throw new Error(`there is no list "${params.kind}"`);
  const { id, title, covers } = kind;
  return { id, title, covers, listing: listingOf(kind) };
}
