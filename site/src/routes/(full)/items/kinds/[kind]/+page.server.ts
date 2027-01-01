import { bowNote } from "#lib/full/named.server.ts";
import { items, spells } from "#lib/full/documents.server.ts";
import { enchantmentsPath } from "#lib/full/enchantments.ts";
import { kindsWith } from "#lib/full/kinds.ts";
import type { Named, Piece } from "#lib/full/links.ts";
import { listingOf } from "#lib/full/lists.server.ts";
import { ruleUrl } from "#lib/full/statlinks.ts";

const kinds = kindsWith([...items.values()].map(({ type }) => type));
export const entries = () => kinds.map(({ id }) => ({ kind: id }));

/** What a reader has to know before the rows. */
const NOTES: Record<string, readonly Piece[]> = {
  weapons: [
    { text: "Damage per second assumes that you attack or shoot without a pause and always hit, until your " },
    { text: "Stamina", href: ruleUrl("weapons") },
    { text: " runs out. It leaves out critical hits, heavy attacks and the armor of the enemy. " },
    ...(bowNote ?? []),
  ], // prettier-ignore
};
/** Said only while it is true of every ingredient. */
const isSold = [...items.values()].some(({ type, obtainable, versions }) =>
  type === "Ingredient" && obtainable && versions.some(({ sources }) => sources.some(({ kind }) => kind === "shop"))); // prettier-ignore
if (!isSold) NOTES.ingredients = [{ text: "Merchants don't sell ingredients." }];
/** The page that says more about the things of a list. */
const MORE: Record<string, Named> = {
  ...Object.fromEntries(
    ["weapons", "armor", "clothes", "jewelry"].map((id) => [
      id,
      { name: "All enchantments", href: enchantmentsPath },
    ]),
  ),
  ...(spells.size > 0 ? { magic: { name: "All spells", href: "/spells" } } : {}),
};

export function load({ params }: { params: { kind: string } }) {
  const kind = kinds.find(({ id }) => id === params.kind);
  if (!kind) throw new Error(`there is no list "${params.kind}"`);
  const { id, title } = kind;
  return {
    id,
    title,
    note: NOTES[id] ?? [],
    more: MORE[id],
    listing: listingOf(kind),
    kinds: kinds.map(({ id: other, short }) => ({ id: other, short })),
  };
}
