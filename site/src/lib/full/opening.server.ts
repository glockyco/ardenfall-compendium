import { itemUrl } from "./itemlinks.server.ts";
import type { ItemDocument } from "../../../../pipeline/src/publish/document.ts";
import { castUrl } from "./cast.server.ts";
import { linked, type Piece } from "./links.ts";
import { placeAt, placeUrl } from "./places.server.ts";

/** The first sentence, with links to its place and to the things that it takes. */
export function sentenceOf({ easiest }: Pick<ItemDocument, "easiest">): Piece[] {
  if (!easiest) return [];
  const { text, page, place, condition } = easiest;
  const url = castUrl(page);
  const things = [
    ...(page && url ? [{ name: page.name, href: url }] : []),
    ...(condition?.items ?? []).flatMap(({ name, address }) =>
      address ? [{ name, href: itemUrl({ name, address }) }] : [],
    ),
  ];
  if (!place) return linked(text, things);
  // A person can have the name of the place too, so only the words after "in" or "north of" count.
  const { name, address } = place;
  const spots = [`in ${name}`, name.charAt(0).toLowerCase() + name.slice(1)];
  const at = spots.map((spot) => text.lastIndexOf(spot)).find((index) => index >= 0);
  if (at === undefined) return linked(text, things);
  const own = { name: placeAt(address).name, href: placeUrl(address) };
  return [...linked(text.slice(0, at), things), ...linked(text.slice(at), [own, ...things])];
}
