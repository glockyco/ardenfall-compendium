import { items } from "#lib/full/documents.server.ts";
import { kindsWith } from "#lib/full/kinds.ts";
import { listingOf } from "#lib/full/lists.server.ts";

const kinds = kindsWith([...items.values()].map(({ type }) => type));
export const entries = () => kinds.map(({ id }) => ({ kind: id }));

export function load({ params }: { params: { kind: string } }) {
  const kind = kinds.find(({ id }) => id === params.kind);
  if (!kind) throw new Error(`there is no list "${params.kind}"`);
  const { id, title, note } = kind;
  return {
    id,
    title,
    note,
    listing: listingOf(kind),
    kinds: kinds.map(({ id: other, title: name }) => ({ id: other, title: name })),
  };
}
