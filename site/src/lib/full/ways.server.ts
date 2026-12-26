import type { Condition } from "../../../../pipeline/src/publish/document.ts";
import { hasGuide } from "#lib/build.ts";
import { guidePath } from "#lib/site.ts";
import { linked, type Piece } from "./links.ts";

/** What the quest guide shows with pictures, by the words of a record in `pipeline/plays`. */
const shown = hasGuide ? [{ name: "The vent in Bisawa", href: `${guidePath}#vent` }] : [];

/** What the text of a condition names and has a page. */
export const linksOf = (items: Condition["items"]) =>
  items.flatMap(({ name, address }) => (address ? [{ name, href: `/items/${address}` }] : []));

/** The only way there, where nobody walks, jumps or swims. */
export function wayOf(conditions: readonly Condition[]): Piece[] | undefined {
  const way = conditions.find(({ kind }) => kind === "way");
  return way && linked(way.text, [...linksOf(way.items), ...shown]);
}
