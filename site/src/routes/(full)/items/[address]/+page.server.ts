import { lookOf, pictureOf } from "#lib/full/cast.server.ts";
import { itemAt, items, names, placeDocuments, spells } from "#lib/full/documents.server.ts";
import { rivalsOf } from "#lib/full/compare.server.ts";
import type { AboutVersion } from "#lib/full/facts.ts";
import { recipesOf } from "#lib/full/itemsources.server.ts";
import { sourcesOf } from "#lib/full/itemways.server.ts";
import { onlyFirst, peopleNamed, wayTo } from "#lib/full/named.server.ts";
import type { Look } from "#lib/full/photos.ts";
import { questLook, questPartsAt } from "#lib/full/questlinks.server.ts";
import { questUrl } from "#lib/full/quests.server.ts";
import { confirmed, easiestVersion, idOf } from "#lib/full/sources.ts";

/** A door can have the name of the place behind it. */
const placeCalled = new Map(
  [...placeDocuments.values()].map(({ name, address }) => [name, `/places/${address}`]),
);

export const entries = () => [...items.keys()].map((address) => ({ address }));

/** What leads to a place, a person, a creature or a spell. Each of them has its addresses among its own. */
const elsewhere = new Set(["place", "page", "spells", "sources"]);

/** The page of an item holds every source of each version. */
export function load({ params: { address } }: { params: { address: string } }) {
  const item = itemAt(address);
  const linked = new Set<string>();
  const collect = (value: unknown): void => {
    if (Array.isArray(value)) return value.forEach(collect);
    if (typeof value !== "object" || value === null) return;
    if ("address" in value && typeof value.address === "string") linked.add(value.address);
    for (const [key, part] of Object.entries(value)) if (!elsewhere.has(key)) collect(part);
  };
  const versions = item.versions.map((version, at) => ({
    name: version.name,
    book: version.facts.book && { pages: version.facts.book.pages, pictureSha256: version.facts.book.pictureSha256 }, // prettier-ignore
    raises: version.facts.book?.raises ?? null,
    teaches: version.facts.teaches,
    withoutSource: version.withoutSource,
    recipes: recipesOf(version),
    sources: sourcesOf(version, at),
  }));
  collect([versions, item.uses]);
  /** The quests that the uses and the sources name. */
  const told = new Set([
    ...item.uses.quests.flatMap(({ quest }) => quest ?? []),
    ...item.versions.flatMap(({ sources }) =>
      confirmed(sources).flatMap(({ kind, from }) => (kind === "reward" && from ? [from] : [])),
    ),
  ]);
  const looks: Record<string, Look> = {};
  for (const other of linked) {
    const look = lookOf(other);
    if (look) looks[other] = look;
  }
  const seen = new Set<string>();
  /** The way to each version. A page is a link where it stands first. */
  const ways = item.versions.map((version) => onlyFirst(wayTo(version), seen));
  /** What its spells call, by the page of the spell. */
  const called = [...spells.values()].flatMap(({ castings }) =>
    castings.flatMap(({ item: tool, summons }) =>
      tool.address === address && summons?.page ? [summons.page.name] : [],
    ),
  );
  // The one that lists and the search name.
  const start = easiestVersion(item);
  const look = lookOf(address);
  return {
    item: {
      address: item.address,
      name: item.name,
      addition: item.addition,
      type: item.type,
      way: item.easiest?.text,
      icon: item.icon,
      uses: {
        ...item.uses,
        opens: item.uses.opens.map((lock) => ({ ...lock, href: placeCalled.get(lock.name) })),
        quests: [
          ...item.uses.quests.map((use) => ({
            ...use,
            look: use.quest ? questLook(use.quest) : undefined,
            named: peopleNamed(use.people),
            href: use.quest ? questUrl(use.quest) : undefined,
          })),
          ...questPartsAt(`/items/${address}`, told).map(({ name, href, look, text, named }) => ({
            quest: name,
            href,
            look,
            text,
            named,
          })),
        ],
      },
      unconfirmed: item.unconfirmed,
      about: item.versions.map((version): AboutVersion => {
        const { book: _, teaches: __, ...facts } = version.facts;
        return {
          id: idOf(version),
          name: version.name,
          label: version.label,
          facts,
        };
      }),
      rivals: rivalsOf(item),
      versions,
      ways,
    },
    first: start ? item.versions.indexOf(start) : 0,
    /** The item itself, as it looks in the game. Several items can share one look, which has no picture. */
    render: pictureOf(address),
    isAcross: typeof look === "object" && look.isAcross,
    looks,
    /** The creatures that an effect names. */
    called: peopleNamed([...new Set(called)]),
    names,
  };
}
