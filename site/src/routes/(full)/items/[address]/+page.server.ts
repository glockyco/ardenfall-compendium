import type { ItemDocument } from "../../../../../../pipeline/src/publish/document.ts";
import { grouped } from "../../../../../../pipeline/src/publish/numbers.ts";
import { lookOf, madeBy, pictureOf } from "#lib/full/cast.server.ts";
import { itemAt, items, names, spells } from "#lib/full/documents.server.ts";
import { rivalsOf } from "#lib/full/compare.server.ts";
import { aboutVersions } from "#lib/full/itemabout.server.ts";
import { enchantmentId } from "#lib/full/enchantments.ts";
import { enchantments } from "#lib/full/enchantments.server.ts";
import { recipesOf } from "#lib/full/itemsources.server.ts";
import { sourcesOf } from "#lib/full/itemways.server.ts";
import { onlyInFiles, peopleNamed, unobtainable, wayTo } from "#lib/full/named.server.ts";
import type { Look } from "#lib/full/photos.ts";
import { isRelated } from "#lib/full/reading.ts";
import { stepsThatGet } from "#lib/full/questguides.server.ts";
import { reachOf } from "#lib/full/reach.server.ts";
import { castersOf } from "#lib/full/spells.server.ts";
import { easiestVersion, money } from "#lib/full/sources.ts";
import { usesOf } from "#lib/full/uses.server.ts";
import { fightingWith } from "#lib/full/weapons.server.ts";
import { islandsPath } from "#lib/guide/islands.ts";

import { loreRead } from "#lib/full/lore.server.ts";

const worthOf = (value: number) =>
  value > 0 ? `Worth ${grouped(value)} ${money}.` : "Can't be sold.";

export const entries = () => [...items.keys()].map((address) => ({ address }));

/** What leads to a place, a person, a creature or a spell. Each of them has its addresses among its own. */
const elsewhere = new Set(["place", "page", "spells", "sources"]);

const booksIn = ({ name, versions }: ItemDocument) =>
  versions.flatMap(({ facts }) => (facts.book ? { name, pages: facts.book.pages } : []));
/** The books that belong to this one, such as the second part of it. */
const relatedTo = (item: ItemDocument) =>
  [...items.values()]
    .filter(
      (other) =>
        other !== item &&
        booksIn(other).some((one) => booksIn(item).some((own) => isRelated(own, one))),
    ) // prettier-ignore
    .map(({ name, address }) => ({ name, href: `/items/${address}`, look: lookOf(address) }));

/** The page of an item holds every source of each version. */
export function load({ params: { address } }: { params: { address: string } }) {
  const item = itemAt(address);
  const uses = usesOf(item);
  const linked = new Set<string>();
  const collect = (value: unknown): void => {
    if (Array.isArray(value)) return value.forEach(collect);
    if (typeof value !== "object" || value === null) return;
    if ("address" in value && typeof value.address === "string") linked.add(value.address);
    for (const [key, part] of Object.entries(value)) if (!elsewhere.has(key)) collect(part);
  };
  // What a player needs for the flight says how to fly itself.
  const isTold = uses.rows.some(({ href }) => href === islandsPath);
  const versions = item.versions.map((version, at) => ({
    name: version.name,
    book: version.facts.book && { pages: version.facts.book.pages, pictureSha256: version.facts.book.pictureSha256 }, // prettier-ignore
    raises: version.facts.book?.raises ?? null,
    teaches: version.facts.teaches,
    recipes: recipesOf(version),
    sources: {
      ...sourcesOf(version, at, uses.rows, item.type === "Money"),
      ...(isTold ? { flight: undefined } : {}),
    },
  }));
  collect([versions, item.uses.ingredientOf]);
  const looks: Record<string, Look> = {};
  for (const other of linked) {
    const look = lookOf(other);
    if (look) looks[other] = look;
  }
  const ways = item.versions.map(wayTo);
  /** What its spells call, by the page of the spell. */
  const called = [...spells.values()].flatMap(({ castings }) =>
    castings.flatMap(({ item: tool, summons }) =>
      tool.address === address && summons?.page ? [summons.page.name] : [],
    ),
  );
  const look = lookOf(address);
  // The one that lists and the search name.
  const start = easiestVersion(item);
  return {
    item: {
      address: item.address,
      name: item.name,
      addition: item.addition,
      type: item.type,
      way: item.easiest?.text,
      /** What search engines show when nobody knows where to get it. */
      worth: worthOf(item.versions[0]!.facts.value),
      /** What stands for it without a picture of its own, as in every list. */
      icon: typeof look === "string" ? look : undefined,
      uses,
      steps: stepsThatGet(address),
      ingredientOf: item.uses.ingredientOf,
      unobtainable: item.obtainable ? null : unobtainable("this", item.whyNot),
      leftOut: onlyInFiles(item.onlyInFiles, "version", "versions"),
      about: aboutVersions(item),
      fighting: fightingWith(address),
      rivals: item.obtainable ? rivalsOf(item) : null,
      reach: reachOf(
        item.versions.map(({ name, facts }) => ({
          name,
          texts: facts.effects.map(({ text }) => text),
        })),
      ),
      casters: castersOf(item),
      versions,
      related: relatedTo(item),
      ways,
    },
    first: start ? item.versions.indexOf(start) : 0,
    /** The item itself, as it looks in the game. Several items can share one look, which has no picture. */
    render: pictureOf(address) ?? pictureOf(madeBy(item)),
    looks,
    /** Those of its enchantments that the page about them has. It leaves out what only the files have. */
    enchantments: item.versions
      .flatMap(({ facts }) => facts.effects)
      .flatMap(({ from, when }) => (from === null ? [] : [enchantmentId(from, when)]))
      .filter((id) => enchantments.some((one) => one.id === id)),
    lore: item.versions.map(({ facts }) => loreRead(address, facts.book?.pages ?? [])),
    /** The creatures that an effect names. */
    called: peopleNamed([...new Set(called)]),
    names,
  };
}
