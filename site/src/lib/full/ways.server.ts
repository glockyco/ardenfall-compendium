import { itemUrl } from "./itemlinks.server.ts";
import type { Condition, Link, Source } from "../../../../pipeline/src/publish/document.ts";
import { items } from "./documents.server.ts";
import { linked, type Piece } from "./links.ts";
import { isKilling, isSteady } from "./sources.ts";
import { atPlace, span } from "./words.ts";
import { placePath } from "./placelinks.ts";

/** The name that a new player has for a place, before they know its real one. */
const known = new Map([["katsowa-coastal-cavern", "the first cave"]]);

/** What the text of a condition names and has a page. */
export const linksOf = (some: Condition["items"]) =>
  some.flatMap(({ name, address }) =>
    address ? [{ name, href: itemUrl({ name, address }) }] : [],
  );

/** The creatures that always drop an item, where nobody needs that item to get there. */
function droppersOf({ name, address }: Link): Source[] {
  const version = items.get(address ?? "")?.versions.find((each) => each.name === name);
  return (version?.sources ?? []).filter(
    (source) =>
      source.kind === "creature" &&
      isSteady(source) &&
      !isKilling(source) &&
      !source.conditions.some(({ kind }) => kind === "way" || kind === "itself"),
  );
}

/** The creature that has everything the way asks for, such as `The Lantern Crab in the first cave drops 4 of each.` */
function giverOf(needed: Condition["items"]): Piece[] {
  const [first, ...others] = needed.map(droppersOf);
  for (const source of first ?? []) {
    const { from, page, place, amount } = source;
    const isSame = (other: Source) =>
      other.page?.address === page?.address &&
      other.place?.address === place?.address &&
      other.amount.from === amount.from &&
      other.amount.to === amount.to;
    if (!from || !page || !place || !others.every((some) => some.some(isSame))) continue;
    const usual = known.get(place.address);
    const count = span(amount.from, amount.to);
    return [
      { text: " The " },
      { text: from, href: `/creatures/${page.address}` },
      { text: usual ? " in " : " " },
      { text: usual ?? atPlace(place.name), href: placePath(place) },
      { text: ` drops ${count}${needed.length > 1 ? " of each" : ""}.` },
    ];
  }
  return [];
}

/** The way there, where nobody walks, jumps or swims, and who has what it takes. */
export function wayOf(conditions: readonly Condition[]): Piece[] | undefined {
  const way = conditions.find(({ kind }) => kind === "way");
  if (!way) return undefined;
  const needed = linksOf(way.items).flatMap((link) => [
    link,
    { ...link, name: link.name.replace(/^Potion /, "Potions ") },
  ]);
  return [...linked(way.text, needed), ...giverOf(way.items)];
}
