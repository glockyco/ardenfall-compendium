import { itemUrl } from "./itemlinks.server.ts";
import type { Condition, Link, Source } from "../../../../pipeline/src/publish/document.ts";
import { isDemo } from "#lib/build.ts";
import { cavernPath, islandsPath } from "#lib/guide/islands.ts";
import { islandFlight } from "#lib/guide/items.ts";
import { guidePath } from "#lib/site.ts";
import { items } from "./documents.server.ts";
import { linked, type Piece } from "./links.ts";
import { confirmed, isKilling, isSteady } from "./sources.ts";
import { atPlace } from "./words.ts";
import { placePath } from "./placelinks.ts";

/** What the quest guide shows with pictures, by the words of a record in `pipeline/plays`. */
const shown = isDemo
  ? [
      { name: "the vent in Bisawa", href: `${guidePath}#vent` },
      { name: "the northeast island", href: `${islandsPath}#northeast` },
      { name: "the narrow opening", href: cavernPath },
    ]
  : [];
/** The name that a new player has for a place, before they know its real one. */
const known = new Map([["katsowa-coastal-cavern", "the first cave"]]);

/** Where something lies, by the name that a new player has for the place. */
export const whereFirst = ({ name, address }: { name: string; address: string }) => {
  const usual = known.get(address);
  return usual ? `in ${usual}` : atPlace(name);
};

/** What the text of a condition names and has a page. */
export const linksOf = (some: Condition["items"]) =>
  some.flatMap(({ name, address }) =>
    address ? [{ name, href: itemUrl({ name, address }) }] : [],
  );

/** The creatures that always drop an item, where nobody needs that item to get there. */
function droppersOf({ name, address }: Link): Source[] {
  const version = items.get(address ?? "")?.versions.find((each) => each.name === name);
  return confirmed(version?.sources ?? []).filter(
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
    const count = amount.from === amount.to ? `${amount.from}` : `${amount.from} to ${amount.to}`;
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
  return [...linked(way.text, [...needed, ...shown]), ...giverOf(way.items)];
}

/** The texts of the flights to the islands, which take something. A bubble goes to the nearest one. */
const flights = new Set(
  [...items.values()].flatMap(({ versions }) =>
    versions.flatMap(({ sources }) =>
      sources.flatMap(({ place, conditions }) =>
        place && placePath(place).startsWith(`${islandsPath}#`)
          ? conditions.flatMap(({ kind, items: needed, text }) =>
              kind === "way" && needed.length > 0 ? [text] : [],
            )
          : [],
      ),
    ),
  ),
);
export const isFlight = ({ kind, text }: Condition) => kind === "way" && flights.has(text);
/** What a row says instead of the flight. The page of the islands shows it step by step. */
export const toFly: Piece[] = [
  { text: "You have to " },
  { text: "fly there", href: `${islandsPath}#up` },
  { text: "." },
];
/** The flight, for a list in which some row only says that a player has to fly. */
export function flightFor(sources: readonly Pick<Source, "conditions">[]): Piece[] | undefined {
  const flight = sources.flatMap(({ conditions }) => conditions).find(isFlight);
  return flight && wayOf([{ ...flight, text: islandFlight }]);
}
