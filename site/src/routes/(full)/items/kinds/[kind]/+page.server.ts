import { isDemo } from "#lib/build.ts";
import { bowNote } from "#lib/full/named.server.ts";
import { items, spells } from "#lib/full/documents.server.ts";
import { kindsWith } from "#lib/full/kinds.ts";
import type { Piece } from "#lib/full/links.ts";
import { listingOf } from "#lib/full/lists.server.ts";
import { noBrewing } from "#lib/guide/items.ts";

const kinds = kindsWith([...items.values()].map(({ type }) => type));
export const entries = () => kinds.map(({ id }) => ({ kind: id }));

/** What a reader has to know before the rows, or a page that says more about them. */
const NOTES: Record<string, Piece[]> = {
  ...(isDemo ? { ingredients: [{ text: `${noBrewing}, so sell your ingredients.` }] } : {}),
  ...(bowNote ? { weapons: bowNote } : {}),
  ...(spells.size > 0 ? { magic: [{ text: "All spells", href: "/spells" }] } : {}),
};

export function load({ params }: { params: { kind: string } }) {
  const kind = kinds.find(({ id }) => id === params.kind);
  if (!kind) throw new Error(`there is no list "${params.kind}"`);
  const { id, title } = kind;
  return {
    id,
    title,
    note: NOTES[id] ?? [],
    listing: listingOf(kind),
    kinds: kinds.map(({ id: other, title: name }) => ({ id: other, title: name })),
  };
}
