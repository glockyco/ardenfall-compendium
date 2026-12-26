import { lookOf } from "#lib/full/cast.server.ts";
import { itemAt, items, names } from "#lib/full/documents.server.ts";
import { hasGuide, hasQuestPages } from "#lib/build.ts";
import { plants } from "#lib/guide/content.ts";
import { guidePath } from "#lib/site.ts";
import { aboutOf } from "#lib/full/facts.ts";
import { recipesOf } from "#lib/full/itemsources.server.ts";
import { sourcesOf } from "#lib/full/itemways.server.ts";
import { photosOf } from "#lib/full/photos.server.ts";
import type { Look } from "#lib/full/photos.ts";
import { questPartsAt } from "#lib/full/questlinks.server.ts";
import { questUrl } from "#lib/full/quests.server.ts";
import { confirmed } from "#lib/full/sources.ts";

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
  /** The guide shows the way to its plants in pictures. */
  const plant = hasQuestPages || !hasGuide ? undefined : plants.find(({ name }) => name === item.name); // prettier-ignore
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
  // A version that nobody can get for sure is no good beginning when there is another one.
  const first = item.versions.findIndex(({ sources }) => confirmed(sources).length > 0);
  return {
    item: {
      address: item.address,
      name: item.name,
      addition: item.addition,
      type: item.type,
      icon: item.icon,
      uses: {
        ...item.uses,
        quests: [
          ...item.uses.quests.map((use) => ({
            ...use,
            ...(plant ? { text: [use.text, `${plant.where}.`, plant.way].filter(Boolean).join(" ") } : {}), // prettier-ignore
            href: plant ? `${guidePath}#${plant.ending}` : use.quest ? questUrl(use.quest) : undefined, // prettier-ignore
          })),
          ...questPartsAt(`/items/${address}`, told).map(({ name, href, text }) => ({
            quest: name,
            href,
            text,
          })),
        ],
      },
      unconfirmed: item.unconfirmed,
      about: aboutOf(item.type, item.versions),
      versions,
    },
    first: Math.max(0, first),
    /** The item itself, as it looks in the game. Several items can share one look, which has no picture. */
    render: photosOf("item", address).cutout,
    looks,
    names,
    credit: "Pictures, icons and map: from the game.",
  };
}
